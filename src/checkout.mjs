import { fileURLToPath } from 'node:url';

/** The folder of the installed Windows app that started this process. It has the files of one build. */
export const APP = process.env.CIRCUS_APP;
/** The folder where the app looks for its next build. The app names none when its builds come from elsewhere. */
export const FEED = process.env.CIRCUS_FEED;
/** The branch that the checkout follows. Without one, somebody works in it, and the app shows each commit. */
export const FOLLOWED = process.env.CIRCUS_FOLLOW;
// The programs that start from here, such as Circus Core with its agents, are no part of the app.
delete process.env.CIRCUS_APP;
delete process.env.CIRCUS_FEED;
delete process.env.CIRCUS_FOLLOW;

/** The checkout with the interface and the data. An installed watcher does not lie in it, so the app starts it there. */
export const CHECKOUT = APP ? process.cwd() + '/' : fileURLToPath(new URL('../',import.meta.url));
