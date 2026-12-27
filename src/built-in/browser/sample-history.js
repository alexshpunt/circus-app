// The history and the bookmarks of the sample browser. They are in the memory only. The history starts with a few visits.
const {DAY,rank,complete,splitTyped,wordsOf,siteOf,searchText} = require('./suggest');
const {addressOf} = require('./pages');
const HOUR = DAY / 24;
const VISITS = [['localhost:3000','Lantern Goods',.2],['localhost:3000/checkout','Checkout',.3],['developer.example.com/idempotency','Idempotent requests',5],
  ['localhost:3000','Lantern Goods',26],['localhost:3000/checkout','Checkout',27],['localhost:3000','Lantern Goods',75],['developer.example.com/idempotency','Idempotent requests',98]];

module.exports = function createSampleHistory() {
  let marks = [],visits = VISITS.map(([url,title,hours],index) => ({id:VISITS.length - index,time:Date.now() - hours * HOUR,url,title})),last = VISITS.length;
  const siteAt = url => siteOf('http://' + url);
  const has = (words, {url,title}) => words.every(word => searchText(url,title).includes(word));
  function pagesOf() {
    const pages = new Map();
    for (const {url,title,time} of visits) {
      const page = pages.get(url) ?? {url,title,site:siteAt(url),count:0,last:time};
      page.count++;
      pages.set(url,page);
    }
    return [...pages.values()];
  }
  const listed = (all, {search = '',after,limit}) => {
    const words = wordsOf(search),from = after ? all.findIndex(({id}) => id === after.id) + 1 : 0;
    return all.slice(from).filter(page => has(words,page)).slice(0,limit);
  };
  return {
    bookmarks:{
      async add({url,title}) {
        if (!marks.some(mark => mark.url === url)) marks = [{id:++last,url,title},...marks];
      },
      async remove(url) {
        marks = marks.filter(mark => mark.url !== url);
      },
      has:async url => marks.some(mark => mark.url === url),
      list:async question => listed(marks,question)
    },
    async record(url, title) {
      visits = [{id:++last,time:Date.now(),url,title},...visits];
    },
    async suggest(text) {
      const words = wordsOf(text),pages = pagesOf(),{rest} = splitTyped(text.toLowerCase());
      if (!words.length) return {pages:[],completed:null};
      const sites = Object.entries(Object.groupBy(pages,({site}) => site)).filter(([site]) => site.startsWith(rest))
        .map(([site,own]) => ({site,url:'http://' + own[0].url,count:own.reduce((sum,{count}) => sum + count,0)}));
      const completed = complete(sites,text),visited = new Map(pages.map(page => [page.url,page]));
      const saved = marks.filter(page => has(words,page)).map(page => ({count:0,last:0,...visited.get(page.url),...page,site:siteAt(page.url),page:page.url}));
      return {pages:rank(pages.filter(page => has(words,page)),saved,text,Date.now()),completed:completed && {...completed,url:addressOf(completed.url)}};
    },
    async remove(url) {
      visits = visits.filter(visit => visit.url !== url);
    },
    async removeVisit(id) {
      visits = visits.filter(visit => visit.id !== id);
    },
    async clear() {
      visits = [];
    },
    list:async question => listed(visits,question)
  };
};
