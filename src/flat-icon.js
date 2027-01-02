// The flat form of a color drawing: the same shapes, each in one plain color of a small set. No gradient, no light, no depth.
// Ten colors with three tones each, so that two icons next to each other always belong together.
const tones = {
  blue:['#1d4fd7','#3b82f6','#bcd7ff'],sky:['#0b78b8','#25aef0','#b5e6ff'],teal:['#0b7c74','#14b8a6','#a9efe2'],green:['#158043','#2fbf62','#b6f2c9'],
  yellow:['#d98a00','#ffc526','#ffeaa3'],orange:['#cf5208','#ff8a2b','#ffd5ae'],red:['#bd2626','#f2504a','#ffc9c6'],pink:['#bf2373','#f0569f','#ffcbe2'],
  violet:['#6231cf','#9061f5','#dccdff'],slate:['#42526b','#7e8fa9','#d3dbe7']
};
const channel = value => (value /= 255) <= .04045 ? value/12.92 : ((value+.055)/1.055)**2.4;
function lab(hex) {
  const full = hex.length === 4 ? hex.replace(/[^#]/g,'$&$&') : hex;
  const [r,g,b] = [1,3,5].map(at => channel(parseInt(full.slice(at,at+2),16)));
  const [l,m,s] = [.4122*r+.5363*g+.0514*b,.2119*r+.6807*g+.1074*b,.0883*r+.2817*g+.6300*b].map(Math.cbrt);
  return [.2105*l+.7936*m-.0041*s,1.9780*l-2.4286*m+.4506*s,.0259*l+.7828*m-.8087*s];
}
const palette = Object.values(tones).flat().map(hex => ({hex,lab:lab(hex)}));
const distance = (a,b) => ((a[0]-b[0])*.8)**2+(a[1]-b[1])**2+(a[2]-b[2])**2;
/** The color of the set that is next to this one. White and near black stay. */
function plain([l,a,b]) {
  const chroma = Math.hypot(a,b);
  if (l > .965 || l > .93 && chroma < .03) return '#fff';
  if (chroma < .028) return tones.slate[l < .56 ? 0 : l < .8 ? 1 : 2];
  return palette.reduce((best,one) => distance(one.lab,[l,a,b]) < distance(best.lab,[l,a,b]) ? one : best).hex;
}
const number = (tag,name) => Number(tag.match(new RegExp(' '+name+'="([^"]+)"'))?.[1]);
/** The color of a gradient at the middle of its icon, or nothing for a layer that only adds light or shade. */
function colorOf([,tag,inner],[x,y]) {
  const stops = [...inner.matchAll(/<stop([^>]*)>/g)].map(([,stop]) => ({at:number(stop,'offset')||0,color:stop.match(/stop-color="(#[^"]+)"/)?.[1] ?? '#000000',seen:!/stop-opacity/.test(stop)}));
  if (stops.some(({seen}) => !seen)) return;
  let t = .4;
  if (tag.startsWith('linear')) {
    const [x1,y1,x2,y2] = ['x1','y1','x2','y2'].map(name => number(tag,name)||0),dx = x2-x1,dy = y2-y1;
    t = ((x-x1)*dx+(y-y1)*dy)/(dx*dx+dy*dy);
  }
  const next = stops.findIndex(({at}) => at >= t),to = stops[next < 0 ? stops.length-1 : next],from = stops[Math.max(0,(next < 0 ? stops.length : next)-1)];
  const share = to.at === from.at ? 0 : Math.min(1,Math.max(0,(t-from.at)/(to.at-from.at)));
  const [a,b] = [lab(from.color),lab(to.color)];
  return a.map((value,at) => value+(b[at]-value)*share);
}
/** svg: the inside of a drawing. middle: the middle of its visible part. */
function flat(svg,middle = [8,8]) {
  const paints = new Map();
  for (const found of svg.matchAll(/<((?:linear|radial)Gradient[^>]*)>([\s\S]*?)<\/(?:linear|radial)Gradient>/g)) paints.set(found[1].match(/id="([^"]+)"/)[1],colorOf(found,middle));
  const shapes = svg.replace(/<defs>[\s\S]*?<\/defs>/g,'');
  return shapes.replace(/<(path|rect|circle|ellipse|g)\b[^>]*>/g,tag => {
    const id = tag.match(/url\(#([^)]+)\)/)?.[1];
    if (id && !paints.get(id) && !tag.startsWith('<g')) return '';
    return tag.replace(/ (fill|stroke)="(url\(#([^)]+)\)|#[0-9a-f]{3,6})"/gi,(all,name,value,key) => {
      const color = key ? paints.get(key) : lab(value);
      return color ? ` ${name}="${plain(color)}"` : '';
    }).replace(/ fill-opacity="[^"]+"/,'');
  });
}
module.exports = flat;
