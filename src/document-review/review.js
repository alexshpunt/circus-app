// The views that have marks of their own. `steps` keeps the history of all marks.
const documentPlayers=steps=>({
  sound:require('document-review/sound')({textIcon,composerIcon,Pop,time:filmTime,documentAnchor,steps}),
  model:require('document-review/model')({textIcon,documentAnchor,steps,markedPicture})
});
// The documents that the agent made. Files shows them above the project.
function agentDocuments(){
  return {
    documents:reviewDocuments(),
    // The example already has a question about the first document.
    question(doc){
      const target=doc.page.querySelector('.trial-length'),range=new Range();
      range.selectNodeContents(target);
      const note={doc,target,scope:'Pricing',range,quote:target.textContent,text:'',messages:[]};
      note.messages.push({question:'Do I need a card to start?',answer:pricingAnswer(note,'card')});
      return note;
    }
  };
}
