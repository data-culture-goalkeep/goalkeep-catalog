const MON={jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,sept:9,oct:10,nov:11,dec:12,january:1,february:2,march:3,april:4,june:6,july:7,august:8,september:9,october:10,november:11,december:12};
const Q='(?:((?:[Aa]bout|[Aa]round|[Cc]irca|[Bb]y|[Ee]arly|[Mm]id|[Ll]ate|[Bb]efore|[Aa]fter|[Ww]eek of|c\\.|~)(?:\\s*~?\\s*(?:early|mid|late))?)[\\s-]*)?';
const MN='(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\\.?';
const D1='(\\d{4}-\\d{2}(?:-\\d{2})?(?:/\\d{2})?|\\d{2}-\\d{2}(?:/\\d{2})?|\\d{1,2}(?:[-–]\\d{1,2})?\\s+'+MN+'(?:\\s+\\d{4})?|'+MN+'(?:[-–]'+MN+')?\\s+\\d{4})';
const RNG='(?:\\s*(?:to|–|-|and)\\s*(\\d{4}-\\d{2}-\\d{2}|\\d{4}-\\d{2}|\\d{2}-\\d{2}))?';
const TOK=new RegExp('(^|[.;]\\s+|\\n+)'+Q+D1+RNG+'(?:\\s*\\([^)]{0,40}\\))?\\s*[:,]?\\s+','g');
function toDate(tok,year){ // returns {y,m,d,prec}
  let m; tok=tok.replace(/\/\d{2}$/,'');
  if((m=tok.match(/^(\d{4})-(\d{2})(?:-(\d{2}))?$/))&&+m[2]>=1&&+m[2]<=12) return {y:+m[1],m:+m[2],d:m[3]?+m[3]:null,prec:m[3]?'day':'month'};
  if((m=tok.match(/^(\d{2})-(\d{2})$/))&&year&&+m[1]>=1&&+m[1]<=12) return {y:year,m:+m[1],d:+m[2],prec:'day'};
  if((m=tok.match(/^(\d{1,2})(?:[-–]\d{1,2})?\s+([A-Za-z]+)\.?(?:\s+(\d{4}))?$/))){const mo=MON[m[2].toLowerCase()];const y=m[3]?+m[3]:year;if(mo&&y)return {y,m:mo,d:+m[1],prec:'day'};}
  if((m=tok.match(/^([A-Za-z]+)\.?(?:[-–][A-Za-z]+\.?)?\s+(\d{4})$/))){const mo=MON[m[1].toLowerCase()];if(mo)return {y:+m[2],m:mo,d:null,prec:'month'};}
  return null;
}
function parseHistory(txt){
  if(!txt) return {events:[],rest:''};
  txt=txt.replace(/^\s*Background:\s*/i,'').replace(/~\s*Week of\s+/gi,'~');
  const hits=[];let m;TOK.lastIndex=0;
  while((m=TOK.exec(txt))){hits.push({start:m.index+m[1].length,end:TOK.lastIndex,q:m[2]||'',d1:m[3],d2:m[4]||''});}
  const events=[];let year=null,prev=null;
  const lead=hits.length?txt.slice(0,hits[0].start).trim():txt.trim();
  for(let i=0;i<hits.length;i++){
    const h=hits[i];const text=txt.slice(h.end, i+1<hits.length?hits[i+1].start:txt.length).trim().replace(/[.;]\s*$/,'');
    let dt=toDate(h.d1,year);
    if(!dt){ if(events.length) events.at(-1).text+=' '+txt.slice(h.start,h.end)+text; continue; }
    // month-day before the previous date in the same year => next year
    if(!/\d{4}/.test(h.d1)&&prev&&(dt.m<prev.m-2)) dt.y+=1;
    year=dt.y; let end=null;
    if(h.d2){ end=toDate(h.d2.length===5?h.d2:h.d2,year); if(end&&end.m<dt.m&&h.d2.length===5) end.y+=1; }
    events.push({y:dt.y,m:dt.m,d:dt.d,prec:dt.prec,approx:!!h.q,q:h.q,end,text});
    prev=dt;
  }
  return {events,lead};
}
//if(typeof module!=='undefined') module.exports={parseHistory};
