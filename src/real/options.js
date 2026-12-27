// The options of a session in the form of the model menu and the reasoning scale.
const withoutOptions = {models:[],levels:[]};

const optionOf = (options, category) => options.find(option => option.category === category && option.type === 'select');
// OpenCode gives a flat list with the provider in the name.
function modelEntry({value,name}, provider) {
  const at = provider ? -1 : name.indexOf(' / ');
  return {key:value,id:at < 0 ? name : name.slice(at + 3),from:provider ?? (at < 0 ? '' : name.slice(0,at))};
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
