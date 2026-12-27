// The workbook of the example, equal to payment-fees.xlsx of samples/documents.py, with its formulas calculated.
const months = [['July',1180,48250.5,7],['August',1242,51904,9],['September',1391,58716.25,6],['October',1530,66240,11],['November',2264,104870.75,23],['December',1986,91455,0]];
const fees = months.map(([,orders,turnover]) => turnover * .014 + orders * .25);
const sum = values => values.reduce((total,value) => total + value,0);
const column = index => months.map(month => month[index]);

const head = names => names.map(value => ({value,look:'head-cell'}));
const total = [{value:'Total'},{value:sum(column(1)),formula:'=SUM(B4:B9)'},{value:sum(column(2)),kind:'euro',formula:'=SUM(C4:C9)'},
  {value:sum(fees),kind:'euro',formula:'=SUM(D4:D9)'},{value:sum(fees) / sum(column(2)),kind:'share',formula:'=D10/C10'},{value:sum(column(3)),formula:'=SUM(F4:F9)'}];

module.exports = [
  {name:'Fees',columns:[118,82,118,104,76,112],count:30,
    rows:[[{value:'Payment fees, 2026',look:'title-cell'}],[],head(['Month','Orders','Turnover','Fees','Share','Twice charged']).map((cell,index) => index ? {...cell,look:'head-cell number-cell'} : cell),
      ...months.map(([month,orders,turnover,twice],index) => [
        {value:month,look:'line-cell'},{value:orders,look:'line-cell'},{value:turnover,kind:'euro',look:'line-cell'},
        {value:fees[index],kind:'euro',look:'line-cell',formula:`=C${index + 4}*0.014+B${index + 4}*0.25`},
        {value:fees[index] / turnover,kind:'share',look:'line-cell',formula:`=D${index + 4}/C${index + 4}`},
        {value:twice,look:'line-cell',bar:twice / 25}]),
      total.map(cell => ({...cell,look:'total-cell'}))],
    chart:{title:'Fees by month',row:13,labels:months.map(([month]) => month.slice(0,3)),values:fees,width:540,height:264}},
  {name:'Rates',columns:[132,82,90],count:30,
    rows:[['Payment','Share','Fixed fee'].map((value,index) => ({value,look:index ? 'bold-cell number-cell' : 'bold-cell'})),
      ...[['European cards',.014,.25],['Other cards',.029,.25],['Bank transfer',.008,.1]].map(([name,share,fee]) => [{value:name},{value:share,kind:'share'},{value:fee,kind:'euro'}])]}
];
