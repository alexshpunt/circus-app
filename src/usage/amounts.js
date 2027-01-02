// How amounts read in the whole interface: tokens and money.
/** A long chat counts millions of tokens. The limit is where 999.95k would round to 1000k. */
exports.tokenCount = count => {
  if (count < 1000) return String(count);
  const [size,unit] = count < 999950 ? [1000,'k'] : [1e6,'M'];
  return (count / size).toFixed(1).replace('.0','') + unit;
};
exports.money = ({amount,currency}) => {
  const format = value => new Intl.NumberFormat('en-US',{style:'currency',currency}).format(value);
  return amount > 0 && amount < .01 ? '< ' + format(.01) : format(amount);
};
