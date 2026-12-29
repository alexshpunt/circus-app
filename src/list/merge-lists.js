/**
 * Two windows changed the same list of texts or IDs, or null for an empty one. base: the list that both began from.
 * What each window added stays, and what each window took out is out.
 */
module.exports = function mergeLists({own, other, base}) {
  const [mine,theirs,before] = [own,other,base].map(list => list ?? []);
  const all = [...theirs.filter(entry => mine.includes(entry) || !before.includes(entry)),
    ...mine.filter(entry => !theirs.includes(entry) && !before.includes(entry))];
  return all.length ? all : null;
};
