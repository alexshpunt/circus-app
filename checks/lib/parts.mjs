// Divides the checks into parts that take about the same time, for the machines of CI.
import {readFileSync} from 'node:fs';

/** How long each check takes in CI, in seconds, see checks/times.mjs. */
export const readTimes = () => JSON.parse(readFileSync(new URL('times.json',import.meta.url),'utf8'));

/**
 * The longest check goes first, each one into the part that has the least time until then. All machines of a run divide the
 * same names with the same times, so each check is in one part. A check without a time counts as a usual one.
 * @returns {string[][]} The names of each part, the longest first, so that no long check runs alone at the end.
 */
export function divide(names,count,times) {
  const known = names.map(name => times[name]).filter(Boolean).sort((a,b) => a - b),usual = known[known.length >> 1] ?? 1;
  const timeOf = name => times[name] ?? usual;
  const parts = Array.from({length:count},() => ({time:0,names:[]}));
  for (const name of [...names].sort((a,b) => timeOf(b) - timeOf(a) || (a < b ? -1 : 1))) {
    const part = parts.reduce((least,part) => part.time < least.time ? part : least);
    part.time += timeOf(name);
    part.names.push(name);
  }
  return parts.map(({names}) => names);
}
