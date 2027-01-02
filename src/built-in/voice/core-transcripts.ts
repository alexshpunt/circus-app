// `circus voice`: who turns a recording into text. The settings page of Circus uses the same commands as people and
// agents. The choice is in ~/.circus/voice.json. The keys are not in it, so an agent can read and change the file.
import { basename, resolve } from "node:path";

import { createFindKey } from "./core-keys.ts";
import { cancel, download, list, remove } from "./core-downloads.ts";
import { MODELS, transcribe as transcribeHere } from "./core-models.ts";
import addCredit from "./core-credit.ts";
import { check, SERVICES, transcribe as transcribeThere } from "./core-services.ts";
import type { Service } from "./core-services.ts";
import { FILE, NOBODY, change, read } from "./core-settings.ts";
import type { Settings } from "./core-settings.ts";
import { refusal } from "./core-types.ts";
import type { Context, Core } from "./core-types.ts";
import { SPEAKERS } from "./core-speakers.ts";
import { readWav } from "./core-wav.ts";

type Connection = {
  service: string;
  key?: string;
  "key-from"?: string;
  model?: string;
  address?: string;
  "speech-model"?: string;
  voices?: string;
};

/** The Windows app of Circus gives the recording to this program of the user. Circus Core only keeps the choice. */
const PROGRAM = "super-whisper";
const IDS = [NOBODY, ...MODELS.map(({ id }) => id), ...SERVICES.map(({ id }) => id), PROGRAM];

/** All that run on this computer: some write and some speak. */
const LOCAL = [...MODELS, ...SPEAKERS];
const LOCAL_IDS = LOCAL.map(({ id }) => id).join(", ");

const isReady = ({ id }: Service, settings: Settings) =>
  Boolean(settings[id]?.model && (id === "server" ? settings[id].address : settings[id].key));

const service = (id: string) => SERVICES.find((service) => service.id === id);

function known(id: string) {
  if (!IDS.includes(id)) throw refusal("not_found", `there is no ${id}`, `choose one of ${IDS.join(", ")}`);
}

function local(id: string) {
  const model = LOCAL.find((model) => model.id === id);
  if (model) return model;
  throw refusal("not_found", `there is no model ${id}`, `choose one of ${LOCAL_IDS}`);
}

async function state() {
  const [settings, models] = await Promise.all([read(), list(MODELS)]);
  const services = SERVICES.map((service) => ({
    ...service,
    ...settings[service.id],
    isReady: isReady(service, settings),
  }));
  return { used: settings.used, file: FILE, models, services, settings };
}

async function show() {
  const json = await state();
  const mark = ({ id, isReady }: { id: string; isReady: boolean }) =>
    `  ${id === json.used ? "*" : " "} ${id.padEnd(14)} ${isReady ? "ready" : "not set up"}`;
  const rows = [`  ${json.used === NOBODY ? "*" : " "} ${NOBODY}`, ...[...json.models, ...json.services].map(mark)];
  rows.push(`  ${json.used === PROGRAM ? "*" : " "} ${PROGRAM.padEnd(14)} in the Windows app`);
  return { text: `Who makes the text of voice messages:\n${rows.join("\n")}\n\nSettings: ${FILE}`, json };
}

async function use({ source }: { source: string }) {
  known(source);
  const { models, services } = await state();
  if (source !== NOBODY && source !== PROGRAM && ![...models, ...services].find(({ id }) => id === source)?.isReady) {
    const command = service(source) ? `connect ${source}` : `download ${source}`;
    throw refusal("not_ready", `${source} is not set up`, `run \`circus voice ${command}\` first`);
  }
  await change((settings) => ({ ...settings, used: source }));
  return show();
}

export default function addTranscripts(core: Core) {
  const findKey = createFindKey(core.keys);

  /** Asks the service whether it takes the key, which costs nothing, and only then keeps it. */
  async function connect({ service: id, key, "key-from": from, model, address, ...speech }: Connection) {
    const wanted = service(id);
    if (!wanted) throw refusal("not_found", `there is no service ${id}`, "choose openrouter, openai or server");
    const old = (await read())[id];
    const next = {
      ...old,
      model: model ?? old?.model ?? wanted.models?.[0].id,
      ...(id === "server" && {
        address: (address ?? old?.address)?.replace(/\/+$/, ""),
        speechModel: speech["speech-model"] ?? old?.speechModel,
        voices: speech.voices?.split(",").map((voice) => voice.trim()).filter(Boolean) ?? old?.voices,
      }),
      key: key ? "saved" : (from ?? old?.key),
    };
    if (!next.model && !next.speechModel) throw refusal("usage", "the server needs a --model or a --speech-model");
    if (id === "server" && !next.address) throw refusal("usage", "the server needs an --address");
    if (id !== "server" && !next.key) throw refusal("usage", `${wanted.name} needs a --key or --key-from`);
    await check(wanted, next, key ?? (await findKey(id, next)));
    if (key) await core.keys.set(id, key);
    await change((settings) => ({ ...settings, [id]: next }));
    return show();
  }

  async function forget({ source }: { source: string }) {
    if (service(source)) await core.keys.set(source, undefined);
    else await remove(local(source));
    await change(({ [source]: _, ...settings }) => ({
      ...settings,
      used: settings.used === source ? NOBODY : settings.used,
    }));
    return show();
  }

  /** The settings with another model of this service. */
  function withModel(settings: Settings, id: string, model: string): Settings {
    const there = service(id);
    if (!there) throw refusal("usage", "--model is only for a --source that is a service");
    const names = there.models?.map(({ id }) => id);
    if (names && !names.includes(model)) throw refusal("not_found", `${there.name} has no model ${model}`, `choose one of ${names.join(", ")}`);
    return { ...settings, [id]: { ...settings[id], model } };
  }

  async function transcribe({ file, source, model }: { file: string; source?: string; model?: string }, { folder }: Context) {
    let settings = await read();
    const used = source ?? settings.used;
    known(used);
    if (used === NOBODY) throw refusal("not_ready", "nobody makes the text of voice messages", "see `circus voice show`");
    if (used === PROGRAM) throw refusal("not_ready", "only the Windows app of Circus can give a recording to Super Whisper", "name another one with --source");
    if (model) settings = withModel(settings, used, model);
    const wav = await readWav(resolve(folder, file));
    const there = service(used);
    // Without its key the service would get the recording for nothing.
    if (there && !isReady(there, settings)) throw refusal("not_ready", `${used} is not set up`, `run \`circus voice connect ${used}\` first`);
    const text = there
      ? await transcribeThere(there, settings, await findKey(used, settings[used] ?? {}), wav, basename(file))
      : await transcribeHere(used, resolve(folder, file), wav.seconds);
    return { text, json: { text, source: used } };
  }

  core.addCommand("voice show", {
    description: "Show who turns voice messages into text, and the file with these settings",
    run: show,
  });
  core.addCommand("voice use <source>", {
    description: `Choose who does it: ${IDS.join(", ")}`,
    run: use,
  });
  core.addCommand("voice download <model>", {
    description: `Download a model that runs on this computer: ${LOCAL_IDS}`,
    async run({ model }: { model: string }) {
      await download(local(model));
      return show();
    },
  });
  core.addCommand("voice cancel <model>", {
    description: "Stop the download of a model",
    async run({ model }: { model: string }) {
      await cancel(local(model));
      return show();
    },
  });
  core.addCommand("voice connect <service>", {
    description: "Set up openrouter, openai or your own server, after a check of the key without cost",
    options: {
      key: { value: "KEY", description: "The key. It is kept apart from the settings" },
      "key-from": { value: "PLACE", description: "`env:NAME` for a variable, or `pi` for the key that Pi has" },
      model: { value: "MODEL", description: "The model of the service" },
      address: { value: "URL", description: "Of your own server, such as http://localhost:4000/v1" },
      "speech-model": { value: "MODEL", description: "The model of your own server that speaks" },
      voices: { value: "NAMES", description: "The voices of that model, such as alloy,nova" },
    },
    run: connect,
  });
  core.addCommand("voice forget <source>", {
    description: "Delete a downloaded model, or the key of a service",
    run: forget,
  });
  addCredit(core, findKey);
  core.addCommand("voice transcribe <file>", {
    description: "Print the text of a WAV recording. A service gets paid for it",
    options: {
      source: { value: "SOURCE", description: "Another one than the chosen one" },
      model: { value: "MODEL", description: "Another model of a service than the chosen one" },
    },
    run: transcribe,
  });
}
