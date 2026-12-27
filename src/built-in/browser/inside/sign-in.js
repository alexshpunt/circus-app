// Writes a saved login into the sign-in form of the page. The user sends the form.
// Answers what it filled: both, username, password or none. Gone: the page is not the one that the user chose for.
module.exports = function signIn({origin,username,password}) {
  // A page in a sandbox has the address of its site, but not its origin.
  if (window.origin !== origin) return 'gone';
  const inputs = [];
  (function gather(root) {
    for (const element of root.querySelectorAll('*')) {
      if (element.localName === 'input') inputs.push(element);
      if (element.shadowRoot) gather(element.shadowRoot);
    }
  })(document);
  const fields = inputs.filter(field => {
    const {width,height} = field.getBoundingClientRect();
    return !field.disabled && !field.readOnly && width && height && field.checkVisibility({visibilityProperty:true,opacityProperty:true});
  });
  const hint = field => (field.getAttribute('autocomplete') ?? '').toLowerCase().split(/\s+/);
  const focused = field => field.getRootNode().activeElement === field;

  // Two passwords in one form make a new account or change the password.
  const passwords = fields.filter(field => field.type === 'password' && !hint(field).includes('new-password'));
  const asksForOne = field => hint(field).includes('current-password')
    || !fields.some(other => other !== field && other.type === 'password' && other.form === field.form);
  const secret = passwords.find(focused) ?? passwords.find(asksForOne);

  const names = fields.filter(field => ['text','email','tel'].includes(field.type));
  function nameBefore(secret) {
    const before = names.filter(field => field.form === secret.form && fields.indexOf(field) < fields.indexOf(secret));
    return before.findLast(field => hint(field).includes('username')) ?? before.at(-1);
  }
  // Many sites ask for the password only after the username.
  const nameAlone = () => names.find(field => hint(field).includes('username'))
    ?? names.find(field => /user|login|e-?mail|identifier|account/i.test(field.name + ' ' + field.id));

  function write(field,value) {
    field.focus();
    field.value = value;
    field.dispatchEvent(new InputEvent('input',{bubbles:true,composed:true,inputType:'insertReplacementText'}));
    field.dispatchEvent(new Event('change',{bubbles:true}));
  }
  const name = username && (secret ? nameBefore(secret) : nameAlone());
  if (name) write(name,username);
  // The site can change its form as soon as it gets the username.
  if (!secret?.isConnected || secret.type !== 'password') return name ? 'username' : 'none';
  write(secret,password);
  return name ? 'both' : 'password';
};
