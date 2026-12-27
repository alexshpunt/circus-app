// Brings the line that a link names into view and marks it for a moment.
module.exports = function showLine(element) {
  element.scrollIntoView({block:'center'});
  element.animate({backgroundColor:['var(--panel-accent)','transparent']},{duration:1200,easing:'ease-out'});
};
