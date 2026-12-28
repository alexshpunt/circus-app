// The escape codes that the samples of terminals print.
const ESC = '\x1b[';
const style = code => text => `${ESC}${code}m${text}${ESC}0m`;
module.exports = {
  ESC,bold:style('1'),dim:style('90'),red:style('31'),green:style('32'),yellow:style('33'),blue:style('34'),
  magenta:style('35'),cyan:style('36'),boldGreen:style('1;32'),boldRed:style('1;31'),boldCyan:style('1;36'),
  onGreen:style('30;42'),onRed:style('30;41'),onBlue:style('30;46'),
  up:lines => lines ? `${ESC}${lines}A` : '',clearDown:`\r${ESC}J`,clearLine:`\r${ESC}K`,
  // Clears the screen and the history.
  clear:`${ESC}H${ESC}2J${ESC}3J`
};
