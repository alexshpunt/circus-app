// Settings → GIFs: the key for KLIPY.
const createKeyForm = require('./key-form');

module.exports = function createSettings(service) {
  const box = document.createElement('div'),{form,paint} = createKeyForm({service,canRemove:true});
  box.innerHTML = '<h2>GIFs</h2>';
  box.append(form);
  return {name:'GIFs',icon:'Image',box,paint};
};
