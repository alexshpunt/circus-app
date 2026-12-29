// The app that shows each commit at once. Its name, its tent and its teal headers tell it from the finished one.
exports.name = 'Circus Dev';
exports.tent = '#14908a';
// The headers that are the caption of the window. assembleApp() puts these colors after the ones of kit.css.
exports.css = `
:root, [data-theme] {
  --head-paper:color-mix(in srgb,#14908a 24%,var(--sidebar-paper)); --head-strip:var(--head-paper);
  --head-rule:color-mix(in srgb,#14908a 38%,var(--sidebar-rule));
}
`;
