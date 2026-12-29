// The mark for no color of its own: an empty circle with a line through it. Only in the choice of a color:
// next to a command it reads as “forbidden”.
module.exports = `
.look-none {
  box-sizing:border-box;border:1.35px solid var(--ink-secondary);border-radius:50%;
  background:linear-gradient(135deg,transparent calc(50% - .7px),var(--ink-secondary) 0 calc(50% + .7px),transparent 0);
}
`;
