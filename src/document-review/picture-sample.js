// A synthetic screenshot of the pricing page on a phone, with small mistakes to find:
// the yearly label is cut, the Studio price touches the edge and the second button is hard to read.
function samplePicture(){
  const green='#a9d8bb',ink='#24352c',soft='#66756c';
  const text=(x,y,size,value,more='')=>`<text x="${x}" y="${y}" font-size="${size}" ${more}>${value}</text>`;
  const plan=(y,name,price,x,lines)=>`<rect x="24" y="${y}" width="372" height="206" rx="14" fill="#fff" stroke="#d9e2db"/>
    ${text(44,y+36,20,name,'font-weight="600"')}${text(x,y+38,30,price,'font-weight="700"')}
    ${lines.map((line,i)=>text(44,y+70+i*24,15,line,`fill="${soft}"`)).join('')}`;
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="420" height="760" viewBox="0 0 420 760" font-family="Segoe UI,system-ui,sans-serif" fill="${ink}">
    <defs><clipPath id="cut"><rect x="210" y="176" width="150" height="44"/></clipPath></defs>
    <rect width="420" height="760" fill="#f6faf7"/>
    ${text(24,32,14,'9:41','font-weight="600"')}<rect x="368" y="21" width="26" height="12" rx="3" fill="none" stroke="${ink}"/><rect x="370" y="23" width="18" height="8" rx="1.500" fill="${ink}"/>
    ${text(24,78,17,'Fieldwork','font-weight="600"')}<path d="M370 66h26m-26 7h26m-26 7h26" stroke="${ink}" stroke-width="2"/>
    ${text(24,130,34,'Find your plan','font-weight="700"')}${text(24,158,15,'Try any plan free for 14 days.',`fill="${soft}"`)}
    <rect x="24" y="176" width="336" height="44" rx="22" fill="#e6efe9"/><rect x="28" y="180" width="160" height="36" rx="18" fill="${green}"/>
    ${text(76,204,15,'Monthly','font-weight="600"')}<g clip-path="url(#cut)">${text(232,204,15,'Yearly · Save 20% today')}</g>
    ${plan(240,'Solo','$10',324,['1 photographer','20 GB of storage','Private galleries'])}
    <rect x="44" y="384" width="332" height="44" rx="22" fill="${ink}"/>${text(210,412,16,'Try Solo','fill="#fff" text-anchor="middle" font-weight="600"')}
    ${plan(466,'Studio','$25',344,['Up to 5 members','200 GB of storage','Custom domain'])}
    <rect x="44" y="610" width="332" height="44" rx="22" fill="${green}"/>${text(210,638,16,'Try Studio','fill="#d6eadd" text-anchor="middle" font-weight="600"')}
    ${text(24,712,16,'What happens after the trial?')}<path d="m384 702 6 6 6-6" fill="none" stroke="${ink}" stroke-width="1.500"/><path d="M24 732h372" stroke="#d9e2db"/>
  </svg>`;
  return 'data:image/svg+xml,'+encodeURIComponent(svg);
}
