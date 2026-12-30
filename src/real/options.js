// The options of a session in the form of the model menu and the reasoning scale.
const withoutOptions = {models:[],levels:[]};

const optionOf = (options, category) => options.find(option => option.category === category && option.type === 'select');
// {size, input, output, images}: the size of the context in tokens and the dollars per million tokens. An agent tells only
// the facts that it knows, and most agents tell none.
const FACTS = 'app.circus/model';
function factsOf({_meta}) {
  const {size,...facts} = _meta?.[FACTS] ?? {};
  // The menu counts in thousands.
  return {...(size && {size:size / 1000}),...facts};
}
// OpenCode gives a flat list with the provider in the name.
function modelEntry(option, provider) {
  const {value,name} = option,at = provider ? -1 : name.indexOf(' / ');
  return {key:value,id:at < 0 ? name : name.slice(at + 3),from:provider ?? (at < 0 ? '' : name.slice(0,at)),...factsOf(option)};
}
function modelEntries(options) {
  return options.flatMap(option => option.options
    ? option.options.map(model => modelEntry(model,option.name))
    : [modelEntry(option)]);
}
function readOptions(options = []) {
  const model = optionOf(options,'model'),level = optionOf(options,'thought_level');
  return {
    ...withoutOptions,
    ...(model && {models:modelEntries(model.options),model:model.currentValue}),
    ...(level && {levels:level.options.map(({value}) => value),level:level.currentValue})
  };
}
module.exports = {
  readOptions,
  optionId:(options, category) => optionOf(options,category)?.configId
};
