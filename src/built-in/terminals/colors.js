// The colors of a terminal. Paper and Warm are those of Circus, and Graphite, Ink and Moss those of Herdr.
// The others are from iTerm2 Color Schemes, MIT.
// Each one: background, text, cursor and the 16 colors of a terminal.
const light = [
  ['paper','Paper','fffdf9 332f29 332f29 332f29 c43c3c 2e7d4f 8f5d00 2559a8 a3135b 0f6f74 6d665c 857d71 d1342f 3b8f5e a86e00 3b74d1 b8307a 1b7c83 1f1c18'],
  ['github-light','GitHub Light','ffffff 1f2328 0969da 1f2328 cf222e 116329 4d2d00 0969da 8250df 1b7c83 59636e 393f46 a40e26 1a7f37 633c01 218bff a475f9 3192aa 818b98'],
  ['latte','Catppuccin Latte','eff1f5 4c4f69 dc8a78 bcc0cc d20f39 40a02b df8e1d 1e66f5 ea76cb 179299 5c5f77 acb0be e7103f 46b02f e49931 3878f6 ef95d7 19a1a8 6c6f85'],
  ['solarized-light','Solarized Light','fdf6e3 657b83 657b83 073642 dc322f 859900 b58900 268bd2 d33682 2aa198 bbb5a2 002b36 cb4b16 586e75 657b83 839496 6c71c4 93a1a1 fdf6e3'],
  ['gruvbox-light','Gruvbox Light','fbf1c7 3c3836 3c3836 fbf1c7 cc241d 98971a d79921 458588 b16286 689d6a 7c6f64 928374 9d0006 79740e b57614 076678 8f3f71 427b58 3c3836'],
  ['dawn','Rosé Pine Dawn','faf4ed 575279 575279 f2e9e1 b4637a 286983 ea9d34 56949f 907aa9 d7827e 575279 9893a5 b4637a 286983 ea9d34 56949f 907aa9 d7827e 575279'],
  ['everforest','Everforest Light','efebd4 5c6a72 f57d26 7a8478 e67e80 9ab373 c1a266 7fbbb3 d699b6 83c092 b2af9f a6b0a0 f85552 8da101 dfa000 3a94c5 df69ba 35a77c fffbef']
];
const dark = [
  ['warm','Warm','282828 d4be98 d8a657 504945 ea6962 a9b665 d8a657 7daea3 d3869b 89b482 d4be98 928374 fb4934 b8bb26 fabd2f 83a598 e09fb0 8ec07c ebdbb2'],
  ['graphite','Graphite','17191d d2d4d9 d2d4d9 45484f dc8c95 a6bd91 d8be87 96b2d7 b5a2ce 8cbdc3 d2d4d9 818793 f0a5ad bad5a2 ead2a1 b0cbef cbb7e6 a4d5db f0f0f2'],
  ['ink','Ink','111720 cdd6e4 cdd6e4 414b5a e58c9a 89c5aa d9be82 91b6ee b9a0e2 85c4d0 cdd6e4 7f91a7 f5a5b2 a5dec3 edd39c accbfa d0b7f4 a0dce5 f0f5fc'],
  ['moss','Moss','151c19 cdd7ce cdd7ce 435248 df978d a0c4a2 d4bc8b 99b9cd bba4c8 8bbdb5 cdd7ce 82968a f1afa3 b8dab9 e9d2a5 b1d0e2 d1bddc a4d6ca eff5ee'],
  ['one-dark','One Dark','21252b abb2bf 528bff 21252b e06c75 98c379 e5c07b 61afef c678dd 56b6c2 abb2bf 767676 e06c75 98c379 e5c07b 61afef c678dd 56b6c2 abb2bf'],
  ['github-dark','GitHub Dark','0d1117 f0f6fc 2f81f7 2f3742 ff7b72 3fb950 d29922 58a6ff be8fff 39c5cf f0f6fc 656c76 ffa198 56d364 e3b341 79c0ff d2a8ff 56d4dd ffffff'],
  ['dracula','Dracula','282a36 f8f8f2 f8f8f2 21222c ff5555 50fa7b f1fa8c bd93f9 ff79c6 8be9fd f8f8f2 6272a4 ff6e6e 69ff94 ffffa5 d6acff ff92df a4ffff ffffff'],
  ['nord','Nord','2e3440 d8dee9 eceff4 3b4252 bf616a a3be8c ebcb8b 81a1c1 b48ead 88c0d0 e5e9f0 596377 bf616a a3be8c ebcb8b 81a1c1 b48ead 8fbcbb eceff4'],
  ['tokyo','Tokyo Night','1a1b26 c0caf5 c0caf5 15161e f7768e 9ece6a e0af68 7aa2f7 bb9af7 7dcfff a9b1d6 414868 ff899d 9fe044 faba4a 8db0ff c7a9ff a4daff c0caf5'],
  ['mocha','Catppuccin Mocha','1e1e2e cdd6f4 f5e0dc 45475a f38ba8 a6e3a1 f9e2af 89b4fa f5c2e7 94e2d5 bac2de 585b70 f7aec2 c2ecbf fcd682 aeccfc f398da b1eae1 a6adc8'],
  ['rose','Rosé Pine','191724 e0def4 e0def4 26233a eb6f92 31748f f6c177 9ccfd8 c4a7e7 ebbcba e0def4 6e6a86 eb6f92 31748f f6c177 9ccfd8 c4a7e7 ebbcba e0def4'],
  ['monokai','Monokai Pro','2d2a2e fcfcfa c1c0c0 2d2a2e ff6188 a9dc76 ffd866 fc9867 ab9df2 78dce8 fcfcfa 727072 ff6188 a9dc76 ffd866 fc9867 ab9df2 78dce8 fcfcfa'],
  ['kanagawa','Kanagawa','1f1f28 dcd7ba dcd7ba 090618 c34043 76946a c0a36e 7e9cd8 957fb8 6a9589 c8c093 727169 e82424 98bb6c e6c384 7fb4ca 938aa9 7aa89f dcd7ba'],
  ['solarized-dark','Solarized Dark','002b36 839496 839496 073642 dc322f 859900 b58900 268bd2 d33682 2aa198 eee8d5 335e69 cb4b16 586e75 657b83 839496 6c71c4 93a1a1 fdf6e3']
];

const rule = colors => {
  const [background,text,cursor,...ansi] = colors.split(' ').map(color => '#' + color);
  return `{--term-bg:${background};--term-fg:${text};--term-cursor:${cursor};--term-selection-bg:color-mix(in srgb,${text} 22%,${background});${ansi.map((color,index) => `--term-color-${index}:${color}`).join(';')}}`;
};
// A terminal names two themes: one for the light Circus and one for the dark one.
module.exports = {
  light,dark,
  styles:[...light,...dark].map(([id,,colors]) => `:is(.term-screen.term-screen,.term-names)[data-light=${id}] ${rule(colors)}
[data-theme=ink] :is(.term-screen.term-screen,.term-names)[data-dark=${id}] ${rule(colors)}`).join('\n')
};
