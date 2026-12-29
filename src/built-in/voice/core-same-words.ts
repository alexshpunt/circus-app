// Whether a voice said the text that it got. It says a number, a sign or a foreign word in its own way, and that is no
// change of the text.
const MOST_WORDS = 6;

const wordsOf = (text: string) => text.toLowerCase().replaceAll("ё", "е").match(/[\p{L}\p{N}\p{S}%&#@]+/gu) ?? [];

/** A free word of one side stands for up to six words of the other. */
export default function hasSameWords(text: string, said: string) {
  const free = /\p{Script=Cyrillic}/u.test(text) ? /[^\p{Script=Cyrillic}]/u : /[^\p{L}]/u;
  const [wanted, heard] = [wordsOf(text), wordsOf(said)];
  // The words of `heard` that can stand for the first words of `wanted`: reached[i] has the numbers of words.
  const reached = Array.from({ length: wanted.length + MOST_WORDS + 1 }, () => new Set<number>());
  reached[0].add(0);
  for (let at = 0; at <= wanted.length; at++) {
    // The set grows during the walk, by the words that stand for nothing.
    for (const place of reached[at]) {
      if (at < wanted.length && wanted[at] === heard[place]) reached[at + 1].add(place + 1);
      for (let more = 0; more <= MOST_WORDS; more++) {
        if (at < wanted.length && free.test(wanted[at]) && place + more <= heard.length) reached[at + 1].add(place + more);
        if (place < heard.length && free.test(heard[place])) reached[at + more].add(place + 1);
      }
    }
  }
  return reached[wanted.length].has(heard.length);
}
