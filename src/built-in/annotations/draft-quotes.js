// Counts the quotes of each mark in the message, so a mark stays as long as something uses it.
// The count comes from the text itself. So Undo in the message returns the quote and its mark.
module.exports=draftEditor=>{
  const owners=new Map();
  return {
    // `changed` gets the new count. `sent` runs once, when the message goes to the agent.
    add(runs,{owner,changed,sent}){
      const text=draftEditor.quoteMarkdown(runs).trim();
      if(!owners.has(owner))owners.set(owner,{quotes:[],count:0,changed,sent});
      const {quotes}=owners.get(owner);
      if(!quotes.some(quote=>quote.text===text))quotes.push({text,runs});
    },
    count(){
      if(!owners.size)return;
      const message=draftEditor.markdown();
      for(const entry of owners.values()){
        const count=entry.quotes.reduce((sum,{text})=>sum+message.split(text).length-1,0);
        if(count===entry.count)continue;
        entry.count=count;entry.changed(count);
      }
    },
    remove(owner){
      const entry=owners.get(owner);
      if(entry)draftEditor.removeQuotes(entry.quotes.map(quote=>quote.runs));
    },
    send(message){
      const list=[...owners.values()];
      owners.clear();
      for(const {quotes,sent} of list)sent(quotes.some(({text})=>message.includes(text)));
    }
  };
};
