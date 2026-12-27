// The picture next to the message, with the marks that the message quotes and their numbers.
// Several quotes from one picture bring it once.
const keyOf = ({artifact,anchor}) => artifact + '@' + (anchor?.shot?.id ?? anchor?.moment ?? anchor?.view ?? '');
const pictures = new Map();
module.exports = {
  keyOf,
  // `owner.quoted` counts the quotes of a mark in the message now (document-review/mark-uses.js).
  quotePicture(mark,owner,{pictureOf,swap}) {
    const old = pictures.get(keyOf(mark));
    const quotes = [...(old?.quotes || []).filter(each => each.owner !== owner && each.owner.quoted),{mark,owner}];
    const picture = pictureOf(quotes.map(each => each.mark));
    if (picture) pictures.set(keyOf(mark),{quotes,src:swap(picture.name,picture.url,old?.src)});
  }
};
