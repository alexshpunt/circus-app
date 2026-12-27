// How an account and its site read in the interface.
const siteOf = origin => origin.replace('https://','');
const nameOf = username => username || 'No username';
const count = (number,one,many = one + 's') => `${number} ${number === 1 ? one : many}`;
module.exports = {siteOf,nameOf,count};
