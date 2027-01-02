// What this copy of Circus is: a checkout, or the package from npm that tools/npm-package.mjs builds.
import { existsSync, readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { CHECKOUT } from '../checkout.mjs';
import { appPreview } from '../live.mjs';

/** Only the package has it. A checkout builds the page from its sources at each load. */
const PAGE = join(CHECKOUT,'page.html');
const isPackage = existsSync(PAGE);

/** The version of the package. A checkout has none. */
export const VERSION = isPackage ? JSON.parse(readFileSync(join(CHECKOUT,'package.json'),'utf8')).version : undefined;
/** How the user starts it. npx takes an old copy without the word latest. */
export const COMMAND = isPackage ? 'npx circus-app@latest' : 'node src/server.mjs';
export const readPage = () => isPackage ? readFile(PAGE,'utf8') : appPreview();

/** Whether a version is higher than another one. Nothing is newer than a checkout. */
export function isNewer(version, other) {
  return !!version && !!other && version.localeCompare(other,'en',{numeric:true}) > 0;
}
