// The colors of each palette: the light side, then the dark one. They color the window, the code and the terminals.
// The values are those of the projects that own them, see THIRD-PARTY-NOTICES.md. Circus has the other ones: Paper, Mist,
// Sage and Graphite, the sidebar where a project has none, and the light side of Nord, from its Snow Storm.
// A side has three groups:
// - the page, the sidebar, the text, the quiet text and the accent
// - code: word, constant, number, string, key, call, name, type, property and note. A dash has the color of the text
// - a terminal: text, cursor and its 16 colors. Its background is the page
const palettes = {
  Paper:[
    'fffdf9 f5efe4 332f29 6d665c 3b82f6 | a3135b a3135b - 1d4f9c a3135b - a3135b - a3135b 6d665c | 332f29 332f29 332f29 c43c3c 2e7d4f 8f5d00 2559a8 a3135b 0f6f74 6d665c 857d71 d1342f 3b8f5e a86e00 3b74d1 b8307a 1b7c83 1f1c18',
    '282828 1d2021 ebdbb2 bdae93 d8a657 | fb7a68 d3869b d3869b b8bb26 8ec07c 8ec07c 8ec07c fabd2f fe8019 a89984 | ebdbb2 d8a657 504945 ea6962 a9b665 d8a657 7daea3 d3869b 89b482 d5c4a1 928374 fb4934 b8bb26 fabd2f 83a598 e09fb0 8ec07c fbf1c7'],
  Mist:[
    'fbfcff e9eff8 202934 576473 356cc7 | a3135b a3135b - 1d4f9c a3135b - a3135b - a3135b 576473 | 202934 356cc7 202934 c13838 2b7b4c 8a5c0a 2b62b8 8a3a9c 0f6f7e 576473 76838f d1342f 388a5c a06c12 3b74d1 a04cb4 1b7c8b 10161e',
    '161b25 212a39 f3f7fa aab6c2 93baff | d3869b d3869b - 83a598 d3869b - d3869b - d3869b aab6c2 | cdd6e4 cdd6e4 414b5a e58c9a 89c5aa d9be82 91b6ee b9a0e2 85c4d0 cdd6e4 7f91a7 f5a5b2 a5dec3 edd39c accbfa d0b7f4 a0dce5 f0f5fc'],
  Sage:[
    'fbfdf9 e7efe6 202934 576473 247664 | a3135b a3135b - 1d4f9c a3135b - a3135b - a3135b 576473 | 26302a 247664 26302a bb3f3a 2b7b4c 85600c 2f67a0 8c4580 1d7468 5c6a60 7a877c cb4a42 388a5c 9a7016 3f7abb a0558f 2a8678 141a16',
    '151e1c 23312b f3f7fa aab6c2 80d7b6 | d3869b d3869b - 83a598 d3869b - d3869b - d3869b aab6c2 | cdd7ce cdd7ce 435248 df978d a0c4a2 d4bc8b 99b9cd bba4c8 8bbdb5 cdd7ce 82968a f1afa3 b8dab9 e9d2a5 b1d0e2 d1bddc a4d6ca eff5ee'],
  Ayu:[
    'fcfcfc eceef0 5c6166 787b80 f29718 | fa8d3e a37acc a37acc 86b300 55b4d4 f2ae49 55b4d4 399ee6 f07171 abadb1 | 5c6166 ffaa33 000000 ea6c6d 6cbf43 eca944 3199e1 9e75c7 46ba94 bababa 686868 f07171 86b300 f2ae49 399ee6 a37acc 4cbf99 d1d1d1',
    '1f2430 171b24 cccac2 707a8c ffcc66 | ffad66 dfbfff dfbfff d5ff80 5ccfe6 ffd173 5ccfe6 73d0ff f28779 6e7c8f | cccac2 ffcc66 171b24 ed8274 87d96c facc6e 6dcbfa dabafa 90e1c6 c7c7c7 686868 f28779 d5ff80 ffd173 73d0ff dfbfff 95e6cb ffffff'],
  Catppuccin:[
    'eff1f5 e6e9ef 4c4f69 6c6f85 8839ef | 8839ef fe640b fe640b 40a02b 1e66f5 1e66f5 1e66f5 df8e1d 7287fd 7c7f93 | 4c4f69 dc8a78 bcc0cc d20f39 40a02b df8e1d 1e66f5 ea76cb 179299 5c5f77 acb0be e7103f 46b02f e49931 3878f6 ef95d7 19a1a8 6c6f85',
    '1e1e2e 181825 cdd6f4 a6adc8 cba6f7 | cba6f7 fab387 fab387 a6e3a1 89b4fa 89b4fa 89b4fa f9e2af b4befe 9399b2 | cdd6f4 f5e0dc 45475a f38ba8 a6e3a1 f9e2af 89b4fa f5c2e7 94e2d5 bac2de 585b70 f7aec2 c2ecbf fcd682 aeccfc f398da b1eae1 a6adc8'],
  Dracula:[
    'fffbeb f3eedb 1f1f1f 6c664b 644ac9 | a3144d 644ac9 644ac9 846e15 036a96 14710a 14710a 036a96 036a96 6c664b | 1f1f1f 1f1f1f fffbeb cb3a2a 14710a 846e15 644ac9 a3144d 036a96 1f1f1f 6c664b d74c3d 198d0c 9e841a 7862d0 bf185a 047fb4 2c2b31',
    '282a36 21222c f8f8f2 6272a4 bd93f9 | ff79c6 bd93f9 bd93f9 f1fa8c 8be9fd 50fa7b 50fa7b 8be9fd 8be9fd 6272a4 | f8f8f2 f8f8f2 21222c ff5555 50fa7b f1fa8c bd93f9 ff79c6 8be9fd f8f8f2 6272a4 ff6e6e 69ff94 ffffa5 d6acff ff92df a4ffff ffffff'],
  Everforest:[
    'fdf6e3 efebd4 5c6a72 829181 8da101 | f85552 df69ba df69ba dfa000 8da101 8da101 8da101 35a77c 3a94c5 939f91 | 5c6a72 f57d26 5c6a72 f85552 8da101 dfa000 3a94c5 df69ba 35a77c dfddc8 939f91 f85552 8da101 dfa000 3a94c5 df69ba 35a77c fffbef',
    '2d353b 232a2e d3c6aa 9da9a0 a7c080 | e67e80 d699b6 d699b6 dbbc7f a7c080 a7c080 a7c080 83c092 7fbbb3 859289 | d3c6aa e69875 475258 e67e80 a7c080 dbbc7f 7fbbb3 d699b6 83c092 d3c6aa 859289 e67e80 a7c080 dbbc7f 7fbbb3 d699b6 83c092 fffbef'],
  GitHub:[
    'ffffff f6f8fa 1f2328 59636e 0969da | cf222e 0550ae 0550ae 0a3069 0550ae 8250df 116329 953800 0550ae 59636e | 1f2328 0969da 1f2328 cf222e 116329 4d2d00 0969da 8250df 1b7c83 59636e 393f46 a40e26 1a7f37 633c01 218bff a475f9 3192aa 818b98',
    '0d1117 010409 e6edf3 9198a1 58a6ff | ff7b72 79c0ff 79c0ff a5d6ff 79c0ff d2a8ff 7ee787 ffa657 79c0ff 9198a1 | f0f6fc 2f81f7 2f3742 ff7b72 3fb950 d29922 58a6ff be8fff 39c5cf f0f6fc 656c76 ffa198 56d364 e3b341 79c0ff d2a8ff 56d4dd ffffff'],
  Graphite:[
    'fcfcfd eeeff2 24272d 5f6673 4a6a94 | 7a5ea6 a8556a a8556a 4f7a3a 3f6ba3 3f6ba3 3f6ba3 8a6a1e 2f7f88 5f6673 | 24272d 24272d 24272d b04a58 4f7a3a 8a6a1e 3f6ba3 7a5ea6 2f7f88 5f6673 7d8490 c25e6c 628d4d 9e7d30 557fb6 8d72b8 44929b 121418',
    '17191d 101215 d2d4d9 9198a3 96b2d7 | b5a2ce dc8c95 dc8c95 a6bd91 96b2d7 96b2d7 96b2d7 d8be87 8cbdc3 818793 | d2d4d9 d2d4d9 45484f dc8c95 a6bd91 d8be87 96b2d7 b5a2ce 8cbdc3 d2d4d9 818793 f0a5ad bad5a2 ead2a1 b0cbef cbb7e6 a4d5db f0f0f2'],
  Gruvbox:[
    'fbf1c7 f2e5bc 3c3836 7c6f64 b57614 | 9d0006 8f3f71 8f3f71 79740e 427b58 427b58 427b58 b57614 af3a03 7c6f64 | 3c3836 3c3836 fbf1c7 cc241d 98971a d79921 458588 b16286 689d6a 7c6f64 928374 9d0006 79740e b57614 076678 8f3f71 427b58 3c3836',
    '282828 1d2021 ebdbb2 a89984 fabd2f | fb4934 d3869b d3869b b8bb26 8ec07c 8ec07c 8ec07c fabd2f fe8019 928374 | ebdbb2 ebdbb2 282828 cc241d 98971a d79921 458588 b16286 689d6a a89984 928374 fb4934 b8bb26 fabd2f 83a598 d3869b 8ec07c ebdbb2'],
  Kanagawa:[
    'f2ecbc e5ddb0 545464 716e61 4d699b | 624c83 cc6d00 b35b79 6f894e 77713f 4d699b 4d699b 597b75 77713f 8a8980 | 545464 43436c 1f1f28 c84053 6f894e 77713f 4d699b b35b79 597b75 545464 8a8980 d7474b 6e915f 836f4a 6693bf 624c83 5e857a 43436c',
    '1f1f28 16161d dcd7ba a6a69c 7e9cd8 | 957fb8 ffa066 d27e99 98bb6c e6c384 7e9cd8 7e9cd8 7aa89f e6c384 727169 | dcd7ba dcd7ba 090618 c34043 76946a c0a36e 7e9cd8 957fb8 6a9589 c8c093 727169 e82424 98bb6c e6c384 7fb4ca 938aa9 7aa89f dcd7ba'],
  'Monokai Pro':[
    'faf4f2 ede7e5 29242a 706b6e cc7a0a | e14775 7058be 7058be cc7a0a 1c8ca8 269d69 e14775 1c8ca8 e16032 a59fa0 | 29242a 706b6e faf4f2 e14775 269d69 cc7a0a e16032 7058be 1c8ca8 29242a a59fa0 e14775 269d69 cc7a0a e16032 7058be 1c8ca8 29242a',
    '2d2a2e 221f22 fcfcfa 939293 ffd866 | ff6188 ab9df2 ab9df2 ffd866 78dce8 a9dc76 ff6188 78dce8 fc9867 727072 | fcfcfa c1c0c0 2d2a2e ff6188 a9dc76 ffd866 fc9867 ab9df2 78dce8 fcfcfa 727072 ff6188 a9dc76 ffd866 fc9867 ab9df2 78dce8 fcfcfa'],
  'Night Owl':[
    'fbfbfb f0f0f0 403f53 90a7b2 4876d6 | 994cc3 bc5454 aa0982 c96765 0c969b 4876d6 994cc3 0c969b 4876d6 989fb1 | 403f53 403f53 403f53 de3d3b 08916a e0af02 288ed7 d6438a 2aa298 bdbdbd 989fb1 de3d3b 08916a daaa01 288ed7 d6438a 2aa298 f0f0f0',
    '011627 010e1a d6deeb 5f7e97 82aaff | c792ea ff5874 f78c6c ecc48d 7fdbca 82aaff caece6 ffcb8b c5e478 637777 | d6deeb 7e57c2 011627 ef5350 22da6e addb67 82aaff c792ea 21c7a8 ffffff 575656 ef5350 22da6e ffeb95 82aaff c792ea 7fdbca ffffff'],
  Nord:[
    'eceff4 e5e9f0 2e3440 4c566a 5e81ac | 5e81ac 5e81ac b48ead a3be8c 8fbcbb 88c0d0 88c0d0 8fbcbb 8fbcbb 616e88 | 414858 5e81ac 3b4252 bf616a 96b17f c5a565 81a1c1 b48ead 7bb3c3 a5abb6 4c566a bf616a 96b17f c5a565 81a1c1 b48ead 82afae eceff4',
    '2e3440 272c36 d8dee9 616e88 88c0d0 | 81a1c1 81a1c1 b48ead a3be8c 8fbcbb 88c0d0 88c0d0 8fbcbb 8fbcbb 616e88 | d8dee9 eceff4 3b4252 bf616a a3be8c ebcb8b 81a1c1 b48ead 88c0d0 e5e9f0 596377 bf616a a3be8c ebcb8b 81a1c1 b48ead 8fbcbb eceff4'],
  One:[
    'fafafa eaeaeb 383a42 696c77 4078f2 | a626a4 986801 986801 50a14f e45649 4078f2 4078f2 c18401 e45649 a0a1a7 | 383a42 526fff 383a42 e45649 50a14f c18401 4078f2 a626a4 0184bc a0a1a7 696c77 ca1243 50a14f 986801 4078f2 a626a4 0184bc fafafa',
    '282c34 21252b abb2bf 7f848e 61afef | c678dd d19a66 d19a66 98c379 e06c75 61afef 61afef e5c07b e06c75 7f848e | abb2bf 528bff 3f4451 e06c75 98c379 e5c07b 61afef c678dd 56b6c2 abb2bf 767676 e06c75 98c379 e5c07b 61afef c678dd 56b6c2 abb2bf'],
  Palenight:[
    'fafafa eceff1 546e7a 90a4ae 9c3eda | 9c3eda f76d47 f76d47 91b859 39adb5 6182b8 6182b8 e2931d 39adb5 90a4ae | 546e7a 272727 272727 e53935 91b859 e2931d 6182b8 9c3eda 39adb5 cfd8dc 90a4ae e53935 91b859 e2931d 6182b8 9c3eda 39adb5 fafafa',
    '292d3e 232635 bfc7d5 676e95 c792ea | c792ea f78c6c f78c6c c3e88d 80cbc4 82aaff 82aaff ffcb6b 80cbc4 697098 | bfc7d5 ffcc00 676e95 ff5572 a9c77d ffcb6b 82aaff c792ea 89ddff ffffff 676e95 ff5572 c3e88d ffcb6b 82aaff c792ea 89ddff ffffff'],
  'Rosé Pine':[
    'faf4ed f2e9e1 464261 797593 907aa9 | 286983 d7827e d7827e ea9d34 56949f d7827e d7827e 56949f 907aa9 9893a5 | 575279 575279 f2e9e1 b4637a 286983 ea9d34 56949f 907aa9 d7827e 575279 9893a5 b4637a 286983 ea9d34 56949f 907aa9 d7827e 575279',
    '191724 16141f e0def4 908caa c4a7e7 | 31748f ebbcba ebbcba f6c177 9ccfd8 ebbcba ebbcba 9ccfd8 c4a7e7 6e6a86 | e0def4 e0def4 26233a eb6f92 31748f f6c177 9ccfd8 c4a7e7 ebbcba e0def4 6e6a86 eb6f92 31748f f6c177 9ccfd8 c4a7e7 ebbcba e0def4'],
  Solarized:[
    'fdf6e3 eee8d5 586e75 657b83 268bd2 | 859900 cb4b16 d33682 2aa198 268bd2 268bd2 268bd2 b58900 268bd2 93a1a1 | 657b83 657b83 073642 dc322f 859900 b58900 268bd2 d33682 2aa198 bbb5a2 002b36 cb4b16 586e75 657b83 839496 6c71c4 93a1a1 fdf6e3',
    '002b36 00212b 93a1a1 839496 268bd2 | 859900 cb4b16 d33682 2aa198 268bd2 268bd2 268bd2 b58900 268bd2 586e75 | 839496 839496 073642 dc322f 859900 b58900 268bd2 d33682 2aa198 eee8d5 335e69 cb4b16 586e75 657b83 839496 6c71c4 93a1a1 fdf6e3'],
  'Tokyo Night':[
    'e1e2e7 d0d5e3 3760bf 6172b0 2e7de9 | 9854f1 b15c00 b15c00 587539 387068 2e7de9 2e7de9 188092 387068 848cb5 | 3760bf 3760bf e9e9ed f52a65 587539 8c6c3e 2e7de9 9854f1 007197 6172b0 a1a6c5 ff4774 5c8524 a27629 358aff a463ff 007ea8 3760bf',
    '1a1b26 16161e c0caf5 737aa2 7aa2f7 | bb9af7 ff9e64 ff9e64 9ece6a 73daca 7aa2f7 7aa2f7 2ac3de 73daca 565f89 | c0caf5 c0caf5 15161e f7768e 9ece6a e0af68 7aa2f7 bb9af7 7dcfff a9b1d6 414868 ff899d 9fe044 faba4a 8db0ff c7a9ff a4daff c0caf5']
};
// These have surfaces and projects of their own in kit.css.
const own = ['Paper','Mist','Sage'];

/** The colors of a palette in a mode, as '#rrggbb'. A part of the code without a color is null. */
function colorsOf(palette,mode) {
  const [surfaces,code,terminal] = palettes[palette][mode === 'Dark' ? 1 : 0].split(' | ')
    .map(group => group.split(' ').map(color => color === '-' ? null : '#'+color));
  const [page,sidebar,text,muted,accent] = surfaces,[ink,cursor,...ansi] = terminal;
  return {page,sidebar,text,muted,accent,code,terminal:{ink,cursor,ansi}};
}

const bytes = color => [1,3,5].map(at => parseInt(color.slice(at,at+2),16));
const linear = color => bytes(color).map(byte => byte/255).map(c => c <= .04045 ? c/12.92 : ((c+.055)/1.055)**2.4);
function light(color) {
  const [r,g,b] = linear(color);
  return .05 + .2126*r + .7152*g + .0722*b;
}
/** The lightness of a color in Oklab, from 0 to 1. */
function lightness(color) {
  const [r,g,b] = linear(color);
  return .2104542553*Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b) + .793617785*Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b)
    - .0040720468*Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);
}
/** The contrast of two colors, from 1 to 21, as in WCAG. */
function contrast(one,other) {
  const [dark,bright] = [light(one),light(other)].sort((a,b) => a-b);
  return bright/dark;
}
/** The color itself, or the nearest shade of it that has this contrast on each of the grounds. */
function readable(color,grounds,least) {
  const end = light(grounds[0]) > .4 ? 0 : 255,from = bytes(color);
  for (let share = 0; share < 1; share += .02) {
    const shade = '#'+from.map(byte => Math.round(byte+(end-byte)*share).toString(16).padStart(2,'0')).join('');
    if (grounds.every(ground => contrast(shade,ground) >= least)) return shade;
  }
  return end ? '#ffffff' : '#000000';
}
module.exports = {names:Object.keys(palettes),own,colorsOf,lightness,contrast,readable};
