// The saved accounts of a site, in the menu of a web page. The app fills the chosen one into the form.
const {siteOf,nameOf} = require('./password-names');
const RESULTS = {
  gone:'The page changed, so nothing was filled in. Choose the account again.',
  none:'This page shows no sign-in form.',
  username:'The username is filled in. Choose the account again when the page asks for the password.'
};

/** button: the menu of the page. page: the number of the web page in the app. openSettings: shows the import. */
module.exports = function savedPasswords({button,page,icon,passwords,openMenu,toast,openSettings}) {
  async function fill(account,document) {
    const filled = await passwords.ask('fill',{page,account,document});
    if (RESULTS[filled]) toast(RESULTS[filled]);
  }
  async function open() {
    const {origin,document,accounts} = await passwords.ask('accounts',{page});
    if (!origin) return toast(RESULTS.gone);
    const items = [
      ...accounts.length ? accounts.map(({id,username}) => ({name:nameOf(username),id})) : [{head:'No saved accounts for ' + siteOf(origin)}],
      {sep:true},{name:accounts.length ? 'Manage passwords' : 'Import passwords…'}
    ];
    openMenu({anchor:button,align:'right',items,onPick:({id}) => id ? attempt(() => fill(id,document)) : openSettings()});
  }
  const attempt = work => work().catch(error => toast(error.message));
  return {
    row(url) {
      const off = !url.startsWith('https://');
      return {name:'Fill in a saved password…',lead:icon,off,desc:off && 'Only on HTTPS pages',run:() => attempt(open)};
    }
  };
};
