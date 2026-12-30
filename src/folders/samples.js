// The folders of the machines in the prototype. The app asks the real machines instead.
const machines = {
  'laptop-wsl':{home:'/home/demo',folders:[
    '/home/demo/.config','/home/demo/dev/circus/docs','/home/demo/dev/circus/src/sidebar','/home/demo/dev/circus/windows',
    '/home/demo/dev/notes','/home/demo/dev/shop/api','/home/demo/dev/shop/web','/home/demo/dev/website/pages','/home/demo/pictures',
    '/srv','/work/api','/work/design','/work/website/assets']},
  'laptop-win':{home:'C:\\Users\\demo',folders:['C:\\dev\\playground','C:\\Users\\demo\\Documents','C:\\Users\\demo\\Pictures']},
  'remote-wsl':{home:'/home/demo',folders:['/home/demo/dev/renderer/shaders','/home/demo/dev/shop']}
};
const DELAY_MS = 150;

module.exports = {
  recent:{
    'laptop-wsl':['~/dev/circus','~/dev/shop','~/dev/website','~/dev/notes'],
    'laptop-win':['C:\\dev\\playground','C:\\Users\\demo\\Documents'],
    'remote-wsl':['~/dev/shop','~/dev/renderer']
  },
  home:machine => machines[machine]?.home,
  async look(machine, path) {
    await new Promise(resolve => setTimeout(resolve,DELAY_MS));
    if (!machines[machine]) throw new Error('This machine does not answer');
    const {home,folders} = machines[machine],line = home.includes('\\') ? '\\' : '/';
    const whole = path.replace(/^~/,() => home).replace(/[\\/]+$/,'') + line;
    const inside = folders.map(folder => folder + line).filter(folder => folder.startsWith(whole));
    if (!inside.length) return null;
    const names = inside.map(folder => folder.slice(whole.length).split(line)[0]).filter(Boolean);
    return {path:whole.slice(0,-1) || line,folders:[...new Set(names)].sort()};
  }
};
