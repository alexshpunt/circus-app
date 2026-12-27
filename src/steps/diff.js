// Lines of code with their numbers: a diff, a part of a file or the matches of a search.

// What two lists share, as pairs of places.
function commonParts(a,b){
  let start=0,endA=a.length,endB=b.length;
  while(start<endA&&start<endB&&a[start]===b[start])start++;
  while(endA>start&&endB>start&&a[endA-1]===b[endB-1]){endA--;endB--}
  const pairs=Array.from({length:start},(_,i)=>[i,i]);
  const rows=endA-start,columns=endB-start;
  if(rows*columns<4e6){
    const best=Array.from({length:rows+1},()=>new Uint32Array(columns+1));
    for(let i=rows-1;i>=0;i--)for(let j=columns-1;j>=0;j--)
      best[i][j]=a[start+i]===b[start+j]?best[i+1][j+1]+1:Math.max(best[i+1][j],best[i][j+1]);
    for(let i=0,j=0;i<rows&&j<columns;){
      if(a[start+i]===b[start+j])pairs.push([start+i++,start+j++]);
      else if(best[i+1][j]>=best[i][j+1])i++;
      else j++;
    }
  }
  for(let i=0;endA+i<a.length;i++)pairs.push([endA+i,endB+i]);
  return pairs;
}
// The words that differ between an old line and the new one. Lines with little in common get no marks.
function changedWords(before,after){
  const [a,b]=[before,after].map(line=>line.match(/\w+|\s+|[^\w\s]/g)||[]);
  const pairs=commonParts(a,b),shared=pairs.reduce((sum,[i])=>sum+a[i].trim().length,0);
  if(shared<Math.max(before.trim().length,after.trim().length)*.4)return [[],[]];
  return [a,b].map((words,side)=>{
    const same=new Set(pairs.map(pair=>pair[side])),ranges=[];let at=0;
    words.forEach((word,n)=>{
      if(!same.has(n)){
        if(ranges.at(-1)?.[1]===at)ranges.at(-1)[1]+=word.length;
        else ranges.push([at,at+word.length]);
      }
      at+=word.length;
    });
    return ranges;
  });
}
const editDiffs=new WeakMap();
function editDiff(edit){
  if(!editDiffs.has(edit))editDiffs.set(edit,diffRows(edit));
  return editDiffs.get(edit);
}
// An agent can know only the changed parts of a file. Then each part has its own place.
function diffRows({parts,...edit}){
  const rows=(parts??[edit]).flatMap(part=>changedRows({...part,path:edit.path}));
  rows.forEach((row,index)=>row.index=index);
  const count=kind=>rows.filter(row=>row.kind===kind).length;
  return {rows,added:count('added'),removed:count('removed')};
}
function changedRows({before='',after='',path,line=1,oldLine=line}){
  const language=codeLanguage(path);
  const [a,b]=[before,after].map(text=>text===''?[]:text.replace(/\n$/,'').split('\n'));
  const [colorsA,colorsB]=[a,b].map(lines=>codeLines(lines.join('\n'),language));
  const rows=[];let i=0,j=0;
  for(const [nextA,nextB] of [...commonParts(a,b),[a.length,b.length]]){
    const removed=nextA-i,added=nextB-j;
    const marks=Array.from({length:Math.min(removed,added)},(_,n)=>changedWords(a[i+n],b[j+n]));
    for(let n=0;n<removed;n++)rows.push({kind:'removed',number:oldLine+i+n,text:a[i+n],pieces:colorsA[i+n],ranges:marks[n]?.[0]});
    for(let n=0;n<added;n++)rows.push({kind:'added',number:line+j+n,text:b[j+n],pieces:colorsB[j+n],ranges:marks[n]?.[1]});
    if(nextA<a.length)rows.push({kind:'same',number:line+nextB,old:oldLine+nextA,text:b[nextB],pieces:colorsB[nextB]});
    i=nextA+1;j=nextB+1;
  }
  return rows;
}
function diffText(edit){
  const signs={added:'+',removed:'-',same:' '};
  return [`--- ${edit.path}`,`+++ ${edit.path}`,...editDiff(edit).rows.map(row=>signs[row.kind]+row.text)].join('\n');
}

function codeRow({kind='same',number='',pieces,ranges,index}){
  const sign={added:'+',removed:'−'}[kind]||'';
  const place=index===undefined?'':` data-row="${index}"`;
  return `<div class="code-row ${kind}"${place}><span class="number">${number}</span><span class="sign">${sign}</span><code>${piecesHtml(pieces,ranges)||'\u200b'}</code></div>`;
}
function codeGap(rows,label,body=rows.map(codeRow).join('')){
  return `<details class="code-gap"><summary>${rows.length} ${label}${chevron()}</summary>${body}</details>`;
}
function codeBlock(html,style=''){return `<div class="code-rows ${style}">${html}</div>`}
// Three unchanged lines around a change give its place. The rest is one click away.
function diffParts(rows,around=3){
  const runs=[];
  for(const row of rows){
    const same=row.kind==='same';
    if(runs.at(-1)?.same!==same)runs.push({same,rows:[]});
    runs.at(-1).rows.push(row);
  }
  return runs.flatMap((run,n)=>{
    const head=n?around:0,tail=n<runs.length-1?around:0;
    if(!run.same||run.rows.length<head+tail+3)return [{rows:run.rows}];
    const end=run.rows.length-tail;
    return [{rows:run.rows.slice(0,head)},{rows:run.rows.slice(head,end),folded:true},{rows:run.rows.slice(end)}].filter(part=>part.rows.length);
  });
}
function diffHtml(edit){
  const parts=diffParts(editDiff(edit).rows);
  return codeBlock(parts.map(({rows,folded})=>folded?codeGap(rows,'unchanged lines'):rows.map(codeRow).join('')).join(''),'diff');
}
// A long file shows its start.
function fileHtml(text,path,line=1,style='',limit=16){
  const rows=codeLines(text.replace(/\n$/,''),codeLanguage(path)).map((pieces,n)=>({number:line+n,pieces}));
  const cut=rows.length>limit+3?limit:rows.length;
  return codeBlock(rows.slice(0,cut).map(codeRow).join('')+(cut<rows.length?codeGap(rows.slice(cut),'more lines'):''),style);
}
