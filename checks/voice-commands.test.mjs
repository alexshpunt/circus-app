// The commands of the extension "Voice messages" for circus, with a server in place of the services.
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { after, beforeEach } from "node:test";

const home = mkdtempSync(join(tmpdir(), "circus-voice-"));
Object.assign(process.env, { HOME: home, XDG_DATA_HOME: join(home, "data"), VOICE_TEST_KEY: "right" });
const { default: load } = await import("../src/built-in/voice/core.ts");

const commands = new Map();
const keys = new Map();
load({
  addCommand: (usage, { run }) => commands.set(usage.split(" ")[1], run),
  keys: { get: async (name) => keys.get(name), set: async (name, key) => (key ? keys.set(name, key) : keys.delete(name)) },
});
const run = async (name, args = {}) => (await commands.get(name)(args, { folder: home })).json;
const settings = () => JSON.parse(readFileSync(join(home, ".circus", "voice.json"), "utf8"));

const asked = [];
let answer = () => ({ text: "Hello\u001b there" });
const server = createServer(async (request, response) => {
  const parts = [];
  for await (const part of request) parts.push(part);
  asked.push({ path: request.url, body: Buffer.concat(parts).toString("latin1") });
  if (request.headers.authorization !== "Bearer right") response.statusCode = 401;
  response.end(JSON.stringify(request.method === "POST" ? answer(response) : {}));
}).listen(0, "127.0.0.1");
await new Promise((resolve) => server.on("listening", resolve));
const address = `http://127.0.0.1:${server.address().port}/v1`;
const own = { service: "server", address: `${address}/`, model: "whisper-1", "key-from": "env:VOICE_TEST_KEY" };

const wav = Buffer.alloc(44 + 3200);
wav.write("RIFF", 0);
wav.write("WAVEfmt ", 8);
wav.writeUInt16LE(1, 20);
wav.writeUInt16LE(1, 22);
wav.writeUInt32LE(16000, 24);
wav.writeUInt16LE(16, 34);
wav.write("data", 36);
wav.writeUInt32LE(3200, 40);
writeFileSync(join(home, "a.wav"), wav);

beforeEach(() => {
  rmSync(join(home, ".circus"), { recursive: true, force: true });
  asked.length = 0;
});
after(() => {
  server.close();
  rmSync(home, { recursive: true });
});

test("a new user has nobody, and nothing leaves the computer", async () => {
  const state = await run("show");
  assert.equal(state.used, "nobody");
  assert.ok([...state.models, ...state.services].every(({ isReady }) => !isReady));
  await assert.rejects(run("transcribe", { file: "a.wav" }), { kind: "not_ready" });
  await assert.rejects(run("use", { source: "openai" }), { kind: "not_ready" });
  assert.deepEqual(asked, []);
});

test("only the Windows app gives recordings to Super Whisper, and the choice is kept here", async () => {
  assert.equal((await run("use", { source: "super-whisper" })).used, "super-whisper");
  await assert.rejects(run("transcribe", { file: "a.wav" }), { kind: "not_ready", message: /Windows app/ });
  assert.deepEqual(asked, []);
});

test("a service keeps its key apart from the settings and gives a clean text", async () => {
  const state = await run("connect", own);
  assert.equal(state.used, "nobody");
  assert.equal(asked[0].path, "/v1/models");
  await run("use", { source: "server" });
  assert.deepEqual(settings().server, { model: "whisper-1", address, key: "env:VOICE_TEST_KEY" });
  assert.deepEqual(await run("transcribe", { file: "a.wav" }), { text: "Hello  there", source: "server" });
  assert.equal((await run("forget", { source: "server" })).used, "nobody");
});

test("a wrong key changes nothing", async () => {
  process.env.VOICE_WRONG_KEY = "wrong";
  await assert.rejects(run("connect", { ...own, "key-from": "env:VOICE_WRONG_KEY" }), /does not accept this key/);
  await assert.rejects(run("connect", { ...own, "key-from": "right" }), { kind: "bad_settings" });
  assert.ok(!(await run("show")).services.at(-1).isReady);
});

test("an edit of the file helps the service with languages and words", async () => {
  await run("connect", { ...own, model: "gpt-transcribe" });
  const edited = { ...settings(), used: "server", languages: ["ru", "en"], words: ["Circus"], hint: "Slang" };
  writeFileSync(join(home, ".circus", "voice.json"), JSON.stringify(edited));
  await run("transcribe", { file: "a.wav" });
  const { body } = asked.at(-1);
  for (const field of ['"languages[]"\r\n\r\nru', '"languages[]"\r\n\r\nen', '"keywords[]"\r\n\r\nCircus', '"prompt"\r\n\r\nSlang']) {
    assert.ok(body.includes(field), field);
  }
  await run("connect", { service: "server", model: "whisper-1" });
  await run("transcribe", { file: "a.wav" });
  assert.ok(!asked.at(-1).body.includes("[]"));
});

test("one recording goes to another source and model without a change of the settings", async () => {
  await run("connect", own);
  const before = settings();
  await run("transcribe", { file: "a.wav", source: "server", model: "other-1" });
  assert.match(asked.at(-1).body, /other-1/);
  assert.deepEqual(settings(), before);
  const count = asked.length;
  await assert.rejects(run("transcribe", { file: "a.wav", source: "openai", model: "none" }), { kind: "not_found" });
  await assert.rejects(run("transcribe", { file: "a.wav", source: "parakeet-v3", model: "none" }), { kind: "usage" });
  await assert.rejects(run("transcribe", { file: "a.wav", source: "openai" }), { kind: "not_ready" });
  assert.equal(asked.length, count);
});

test("a failure of a service tells its reason", async () => {
  await run("connect", own);
  await run("use", { source: "server" });
  const refused = (status, body) => (response) => {
    response.statusCode = status;
    return body;
  };
  for (const [status, body, reason] of [
    [402, {}, /no credit/],
    [429, {}, /limit/],
    [400, { error: { message: "Too short" } }, /Too short/],
    [200, {}, /no text/],
  ]) {
    answer = refused(status, body);
    await assert.rejects(run("transcribe", { file: "a.wav" }), reason);
  }
});

test("the credit of the accounts comes from the services", async (t) => {
  const answers = {
    "/key": [200, { data: { limit: 10, limit_remaining: 3, usage_monthly: 1.5 } }],
    "/credits": [200, { data: { total_credits: 100.5, total_usage: 25.75 } }],
  };
  const paths = [];
  t.mock.method(globalThis, "fetch", async (url, { headers }) => {
    const { host, pathname } = new URL(url);
    paths.push(host + pathname);
    assert.equal(headers.authorization, "Bearer right");
    const [status, body] = answers[pathname.slice("/api/v1".length)] ?? [200, {}];
    return new Response(JSON.stringify(body), { status });
  });
  const credit = async () => (await run("credit")).services;
  assert.deepEqual(await credit(), [], "a service without a key was asked");
  await run("connect", { service: "openrouter", "key-from": "env:VOICE_TEST_KEY" });
  await run("connect", { service: "openai", "key-from": "env:VOICE_TEST_KEY" });
  paths.length = 0;
  const [openrouter, openai] = await credit();
  assert.deepEqual([openrouter.left, openrouter.keyLimit, openrouter.keyLeft, openrouter.spent], [74.75, 10, 3, 1.5]);
  assert.equal(openrouter.text, "$74.75 left. This key can spend $3.00 more of its limit of $10.00.");
  assert.match(openai.text, /only on its website/);
  assert.match(openai.page, /^https:\/\/platform\.openai\.com\//);
  assert.deepEqual(paths.sort(), ["openrouter.ai/api/v1/credits", "openrouter.ai/api/v1/key"], "OpenAI has no API for the balance");

  const text = async () => (await credit())[0].text;
  answers["/key"][1].data = { limit: null, limit_remaining: null, usage_monthly: 1.5 };
  assert.equal(await text(), "$74.75 left.");
  answers["/credits"][1].data.total_usage = 101;
  assert.equal(await text(), "No credit left.");
  // An ordinary key may not see the account.
  answers["/credits"] = [403, { error: { message: "Only management keys can perform this operation" } }];
  assert.match(await text(), /^This key spent \$1\.50 this month/);
  answers["/credits"] = [500, { error: { message: "Down" } }];
  assert.match((await credit())[0].problem, /Down/);
  answers["/key"] = [401, {}];
  assert.match((await credit())[0].problem, /does not accept this key/);
  assert.equal((await credit())[1].problem, undefined, "one service broke the other one");
});

test("a broken file of settings stays as it is", async () => {
  await run("connect", own);
  const path = join(home, ".circus", "voice.json");
  writeFileSync(path, "{");
  await assert.rejects(run("use", { source: "nobody" }), { kind: "bad_settings" });
  assert.equal(readFileSync(path, "utf8"), "{");
});
