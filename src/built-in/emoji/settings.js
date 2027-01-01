// Settings → GIFs: the key for KLIPY.
const createKeyForm = require('./key-form');

module.exports = function createSettings(service) {
  const box = document.createElement('div'),{form,paint} = createKeyForm({service,canRemove:true});
  box.innerHTML = '<h2>GIFs</h2><div class="settings-card"><div class="settings-block"></div></div>';
  box.querySelector('.settings-block').append(form);
  // The first line of the form says what it is for, as the line below the title of each page does.
  box.querySelector('h2').after(form.querySelector('p'));
  return {name:'GIFs',icon:'Image',box,paint};
};
