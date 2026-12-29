// What the extension uses of Circus Core, see docs/extensions.md there.
export type Chat = { agent: string; session: string };
export type Context = { folder: string; terminal?: string; caller: string };
type Option = { value?: string; description: string };
type Command = {
  description: string;
  options?: Record<string, Option>;
  // The arguments and options have the types that the usage names.
  run(args: any, context: Context): Promise<string | { text: string; json: unknown }>;
};
export type Core = {
  addCommand(usage: string, command: Command): void;
  host(method: string, path: string, body?: unknown): Promise<any>;
  ownChat(context: Context): Promise<Chat | null>;
  keys: { get(service: string): Promise<string | undefined>; set(service: string, key?: string): Promise<void> };
};

/** An error that tells the caller what to do. */
export const refusal = (kind: string, message: string, hint?: string) => Object.assign(new Error(message), { kind, hint });
