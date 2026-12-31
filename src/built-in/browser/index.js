// The browser of Circus: web pages in tabs of the side panel, with comments, drawings and saved passwords.
// It is an extension, so it knows only `circus` (docs/extensions.md) and its own files.
module.exports = function startBrowser(circus) {
  const {passwords,kit} = circus;
  circus.addStyles(require('./styles'));
  circus.addStyles(require('./history-styles'));
  let openPasswords;
  if (passwords) {
    circus.addStyles(require('./password-styles'));
    openPasswords = circus.addSettings(require('./password-settings')({source:passwords,menu:kit.menu,esc:kit.esc,settingsStep:kit.settingsStep})).open;
  }
  // The Windows app shows real pages. Everywhere else the browser draws a few of its own.
  if (circus.webPages) require('./site')(circus,{openPasswords});
  else if (circus.isSample) require('./samples')(circus);
};
