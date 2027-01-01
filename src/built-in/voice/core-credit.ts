// `circus voice credit`: how much money is left at the services with a key, for people, agents and the pages of the settings.
import type { FindKey } from "./core-keys.ts";
import { addressOf, ask, SERVICES } from "./core-services.ts";
import type { Service } from "./core-services.ts";
import { read } from "./core-settings.ts";
import type { Choice } from "./core-settings.ts";
import { refusal } from "./core-types.ts";
import type { Core } from "./core-types.ts";

const WAIT_MS = 15_000;

/** In dollars. left: of the account. keyLeft: of the limit that the user gave this key. spent: with this key this month. */
type Money = { left?: number; keyLimit?: number; keyLeft?: number; spent?: number };
/** Each service of an account. One without `read` has no API for its balance, so there is only the page. */
const ACCOUNTS: Record<string, { page: string; read?: (service: Service, choice: Choice, key?: string) => Promise<Money> }> = {
  openrouter: { page: "https://openrouter.ai/settings/credits", read: readOpenRouter },
  openai: { page: "https://platform.openai.com/settings/organization/billing" },
};

async function readOpenRouter(service: Service, choice: Choice, key?: string): Promise<Money> {
  const get = async (path: string) => {
    const answer = await ask(service, `${addressOf(service.id, choice)}${path}`, key, WAIT_MS);
    const { data } = await answer.json().catch(() => ({}));
    if (!data) throw refusal("service_failed", `${service.name} gave no readable answer.`);
    return data;
  };
  // Only the key of an owner or an administrator may see the credit of the account.
  const getCredits = () => get("/credits").catch((error) => {
    if (error.status === 403) return undefined;
    throw error;
  });
  const [own, account] = await Promise.all([get("/key"), getCredits()]);
  return {
    left: account && account.total_credits - account.total_usage,
    keyLimit: own.limit ?? undefined,
    keyLeft: own.limit_remaining ?? undefined,
    spent: own.usage_monthly,
  };
}

const dollars = (amount: number) => `$${Math.max(0, amount).toFixed(2)}`;

function describe({ name }: Service, { left, keyLimit, keyLeft, spent }: Money) {
  const limit = keyLimit !== undefined && keyLeft !== undefined && `This key can spend ${dollars(keyLeft)} more of its limit of ${dollars(keyLimit)}.`;
  if (left !== undefined) return [left > 0 ? `${dollars(left)} left.` : "No credit left.", limit].filter(Boolean).join(" ");
  if (limit) return limit;
  if (spent !== undefined) return `This key spent ${dollars(spent)} this month. It may not see the credit of the account.`;
  return `${name} shows the balance only on its website.`;
}

export default function addCredit(core: Core, findKey: FindKey) {
  async function creditOf(service: Service, choice: Choice) {
    const { page, read } = ACCOUNTS[service.id];
    const place = { id: service.id, name: service.name, page };
    try {
      const money = (await read?.(service, choice, await findKey(service.id, choice))) ?? {};
      return { ...place, ...money, text: describe(service, money) };
    } catch (error: any) {
      return { ...place, problem: error.message as string, text: error.message as string };
    }
  }
  core.addCommand("voice credit", {
    description: "Show how much money is left at the services that are set up",
    async run() {
      const settings = await read();
      const there = SERVICES.filter((service) => ACCOUNTS[service.id] && settings[service.id]?.key);
      const services = await Promise.all(there.map((service) => creditOf(service, settings[service.id] ?? {})));
      const rows = services.map(({ name, text, page }) => `${name}: ${text}\n  ${page}`);
      return { text: rows.join("\n") || "No service with an account is set up.", json: { services } };
    },
  });
}
