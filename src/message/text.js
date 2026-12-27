// The text of the user's message as the chat shows it. The harness adds a line with the path of each pasted
// image. When the message shows the pictures themselves, these lines only repeat them.
function messageText({user,shots}){
  const line=/^- \[image #\d+\].* — attached as an image[ \t]*(\n|$)/gm;
  const lines=user.match(line)?.length??0;
  if(!lines||lines>(shots?.length??0))return user;
  return user.replace(line,'').replace(/^Attachments:\n(?!- )/m,'').trim();
}
