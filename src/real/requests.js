// What an agent asks the user: a permission or a form with questions. Each open request gives the
// text and the buttons for the chat, and turns the choice of the user into the answer of the protocol.
const CANCELLED = {outcome:{outcome:'cancelled'}};
const DECLINED = {action:'cancel'};

function permissionRequest({title,description,subject,options}) {
  const call = subject?.toolCall ?? {};
  const command = call.rawInput?.command ?? call.title ?? description ?? title;
  const nameOf = id => options.find(({optionId}) => optionId === id);
  return {
    callId:call.toolCallId,
    waits:() => ({text:title,command:Array.isArray(command) ? command.join(' ') : command,choices:options.map(({name}) => name)}),
    answer(text) {
      const option = options.find(({name}) => name === text);
      return option && {outcome:{outcome:'selected',optionId:option.optionId}};
    },
    cancelled:CANCELLED,
    denied:({outcome}) => !!nameOf(outcome?.optionId)?.kind.startsWith('reject'),
    note:() => ''
  };
}

const choicesOf = ({oneOf,anyOf,enum:values}) => (oneOf ?? anyOf ?? values?.map(value => ({const:value})) ?? [])
  .map(choice => ({value:choice.const,label:choice.title ?? String(choice.const)}));
const isOwnAnswer = (name, names) => names.some(other => name !== other && name.startsWith(other + '_'));

function questionOf(message, field) {
  const text = [field.description,field.title].find(text => text?.includes('?'));
  return text ?? message ?? field.description ?? field.title;
}
// An answer in the user's own words has a field of its own next to the field with the choices.
function readFields({message,requestedSchema}) {
  const properties = requestedSchema?.properties ?? {},names = Object.keys(properties);
  return names.filter(name => !isOwnAnswer(name,names)).map(name => {
    const field = properties[name],list = field.type === 'array';
    const choices = field.type === 'boolean'
      ? [{value:true,label:'Yes'},{value:false,label:'No'}]
      : choicesOf(list ? field.items ?? {} : field);
    return {name,list,choices,number:['number','integer'].includes(field.type),
      own:names.find(other => isOwnAnswer(other,[name])),
      text:names.length > 1 ? questionOf(message,field) : message ?? questionOf(message,field)};
  });
}
function fillField(content, {name,list,choices,number,own}, text) {
  const choice = choices.find(({label}) => label === text);
  if (choice) content[name] = list ? [choice.value] : choice.value;
  else if (!choices.length) content[name] = number ? Number(text) : text;
  else {
    content[own ?? name] = text;
    // Codex wants a choice too: its last one stands for an answer in own words.
    const none = own && choices.find(({label}) => /none of the above|other/i.test(label));
    if (none) content[name] = list ? [none.value] : none.value;
  }
}
function questionRequest(params) {
  const fields = params.mode === 'url' ? [] : readFields(params),content = {},said = [];
  let at = 0;
  return {
    waits() {
      if (!fields.length) return {text:[params.message,params.url].filter(Boolean).join(' '),answers:['Continue','Cancel']};
      const {text,choices} = fields[at];
      return {text,answers:choices.map(({label}) => label)};
    },
    // Nothing yet when the form has more questions.
    answer(text) {
      if (!fields.length) return text === 'Cancel' ? DECLINED : {action:'accept',content};
      fillField(content,fields[at],text);
      return ++at < fields.length ? undefined : {action:'accept',content};
    },
    cancelled:DECLINED,
    denied:() => false,
    // The question and the answer stay in the conversation.
    note({content}) {
      for (const {name,own,text,choices} of fields) {
        const value = content?.[own] ?? [content?.[name]].flat().map(value => choices.find(choice => choice.value === value)?.label ?? value).join(', ');
        if (value) said.push(`**${text}**\n\n${value}`);
      }
      return said.join('\n\n');
    }
  };
}

const readers = {'session/request_permission':permissionRequest,'elicitation/create':questionRequest};
module.exports = {
  isRequest:method => method in readers,
  readRequest:({id,method,params}) => ({id,...readers[method](params)})
};
