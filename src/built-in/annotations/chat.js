// The comments of the chat and of the message, and what the contents of Circus get for theirs.
// Only serializable chat and document anchors cross the window boundary, never DOM ranges.
const core=require('./core');

module.exports=function startComments(){
  const {chat,chatPlaces,marks,views,draftEditor,renderComposer,composerIcon,chevron}=core;
  const drafts=()=>marks.filter(m=>!m.sent);
  // The comments on the text of the chat: those of the message and those in an answer.
  const inChat=()=>[...marks,...core.chatMarks()];
  const meaning=r=>({'❓':'Explain this','🚫':'Exclude this'}[r]||r);
  const drawings=require('./drawing')(core);
  const pictureOf=marks=>marks[0].anchor?.shot&&drawings.picture(marks)||views.picture(marks);
  const shared={...core,drafts,inChat,meaning,revealDocument:views.reveal,syncDocument:views.sync,
    attachPicture(marks){const picture=pictureOf(marks);return picture&&draftEditor.attachImage(picture.name,picture.url)},
    quotePicture:(mark,owner)=>require('./quoted-picture').quotePicture(mark,owner,{pictureOf,swap:draftEditor.swapImage})};
  const openEditor=(...args)=>editor.openEditor(...args);
  const selection=require('./selection')({...shared,openEditor,selected:()=>editor.selected()});
  const collection=require('./collection')({
    ...shared,selection,closePanel:()=>editor.closePanel()
  });
  const editor=require('./editor')({...shared,selection,collection});
  const {documents,format}=collection;
  function refreshChat(){
    for(const row of chat.children)selection.refresh(row);
    selection.lights();
    // A view shows the comments of an answer too.
    views.sync();
  }
  function reveal(mark){
    if(!mark.artifact)selection.reveal(mark);
    else if(views.has(mark))views.reveal(mark);
    else return false;
    return true;
  }
  // The chat can have turns with comments from before.
  refreshChat();
  collection.updateShelf();

  function returned(queue){
    for(const mark of queue.flatMap(({marks:own=[]})=>own))if(marks.includes(mark))selection.refresh(chatPlaces.rowOf(mark));
    collection.updateShelf();
  }
  return {
    annotate:require('./annotator')({...core,feedback:{documents},snapshots:drawings}),
    format,refreshChat,reveal,refresh(){collection.updateShelf();renderComposer()},saved:documents.entries,commentStep:editor.openStep,
    createShelf:options=>require('./shelf')({composerIcon,chevron,...options}),
    /** For message-parts.js in the core. */
    part:{
      has:()=>drafts().length>0,hold:collection.hold,take:collection.take,sent:core.save,
      leaving:documents.sendQuotes,draftChanged:documents.countQuotes,
      returned,drawn:selection.refresh,shown:chatPlaces.showLast,failNext:collection.failNext
    },
    /** The comments that the user did not send become text. The others stay in `marks`, but nothing shows them. */
    stop(){
      editor.keepTyped();
      collection.cancelPending();
      const batch=drafts(),text=batch.length?format(batch):'';
      for(const mark of batch)marks.splice(marks.indexOf(mark),1);
      collection.updateShelf();
      collection.shelf.remove();
      selection.stop();
      renderComposer();
      return text;
    }
  };
};
