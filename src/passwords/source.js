// Where the saved passwords come from. The Windows app keeps them and never gives a password to the interface.
// Without it the chats of a page share a sample, so that the prototype shows every step.
const SAMPLE_STEP_MS = 300;
const SAMPLE_FILE = {
  file:'Chrome Passwords.csv',duplicates:1,withoutAddress:1,withoutPassword:0,unreadable:0,
  logins:[
    {origin:'https://accounts.example.com',username:'mira@example.com',replaces:false},
    {origin:'https://accounts.example.com',username:'mira.work@example.com',replaces:false},
    {origin:'https://shop.example.org',username:'mira',replaces:true},
    {origin:'https://wiki.example.net:8443',username:'',replaces:false}
  ]
};

function createSample() {
  let last = 1,saved = [{id:last,origin:'https://shop.example.org',username:'mira'}];
  const list = () => saved.toSorted((a,b) => a.origin.localeCompare(b.origin) || a.username.localeCompare(b.username));
  const ops = {
    list,
    choose:() => SAMPLE_FILE,
    cancel:() => null,
    import({logins}) {
      const added = logins.map(index => SAMPLE_FILE.logins[index]).filter(login => !login.replaces);
      saved = [...saved,...added.map(({origin,username}) => ({id:++last,origin,username}))];
      return list();
    },
    remove({account}) {
      saved = saved.filter(({id}) => id !== account);
      return list();
    }
  };
  return {ask:(op,data) => new Promise(resolve => setTimeout(() => resolve(ops[op](data)),SAMPLE_STEP_MS))};
}

// An older build of the app has no passwords. It must not show the sample.
module.exports = host => host.passwords ?? (host.native ? null : host.samplePasswords ??= createSample());
