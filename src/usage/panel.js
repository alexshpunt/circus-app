// The tab Usage of the side panel. It has one section below the other, and each one is a module of its own, see section.js.
const usagePanel=(()=>{
  const view=document.createElement('article');
  view.id='docUsage';
  view.tabIndex=0;
  view.setAttribute('aria-label','Usage');
  // From the top to the bottom.
  const sections=[limitsSection,contextPanel,spendingSection];
  view.append(...sections.map(section=>section.view));
  function update(){
    if(!panels?.shows(view.id))return;
    for(const section of sections)section.update();
  }
  return {view,update};
})();
