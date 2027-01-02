const find = (place, name) => require('catalog/' + place).states.find(state => state.name === name);
const PHONE = {phone:true,width:393};
const phone = (name, open) => ({name,...PHONE,open});
const LIST = ['button','Back to the chats'],WORK = ['button','Work of this chat'];

module.exports = {place:'Phone',states:[
  {...find('chat','Conversation'),...PHONE},
  {...find('chat','New chat'),...PHONE},
  phone('List of the chats',({press}) => press(LIST)),
  phone('Work of a chat',({press}) => press(WORK)),
  phone('One view of the work',async ({press,see}) => {
    await press(WORK);
    await press(['button','Files']);
    await see('.phone-name');
  }),
  phone('Work again after a view',async ({press,see}) => {
    await press(WORK);
    await press(['button','Files']);
    await see('#docFiles');
    await press('#panelHeader .phone-back');
  })
]};
