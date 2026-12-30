// A section of the tab Usage: its name and a body for its contents. A module returns {view, update()} with this view.
// update() draws the section anew. The tab calls it only while it is on the screen.
function usageSection(id,name){
  const view=document.createElement('section'),body=document.createElement('div');
  view.id=id;
  view.setAttribute('aria-labelledby',id+'Name');
  view.innerHTML=`<h3 id="${id}Name">${name}</h3>`;
  view.append(body);
  return {view,body};
}
