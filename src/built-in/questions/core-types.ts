// What the extension uses of Circus Core, see docs/extensions.md there.
export type Chat = { agent: string; session: string };
export type Context = { folder: string; terminal?: string; caller: string };
type Option = { value?: string; multiple?: boolean; description: string };
type Command = {
  description: string;
  options?: Record<string, Option>;
  // The arguments and options have the types that the usage names.
  run(args: any, context: Context): Promise<string | { text: string; json: unknown }>;
};
export type Core = {
  addCommand(usage: string, command: Command): void;
  call(method: string, params: unknown): Promise<any>;
  host(method: string, path: string, body?: unknown): Promise<any>;
  ownAgent(context: Context): Promise<string | null>;
  ownChat(context: Context): Promise<Chat | null>;
};

/** An error that tells the caller what to do. */
export const refusal = (kind: string, message: string, hint?: string) => Object.assign(new Error(message), { kind, hint });
