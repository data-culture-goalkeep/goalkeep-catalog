/* ---------- project history: milestones + point lists ---------- */
const H_ABBR = /\b(e\.g|i\.e|vs|approx|c|Dr|Mr|Ms|Mrs|No|St|etc|incl)\.$/i;
function sentences(t){
  const out = []; let buf = '';
  for(const part of String(t).trim().split(/(?<=[.!?])\s+(?=[A-Z\u20B90-9("'])/)){
    buf = buf ? buf + ' ' + part : part;
    if(!H_ABBR.test(buf)){ out.push(buf); buf = ''; }
  }
  if(buf) out.push(buf);
  return out;
}
const H_MON = '(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)';
const H_MI = {jan:0,feb:1,mar:2,apr:3,may:4,jun:5,jul:6,aug:7,sep:8,oct:9,nov:10,dec:11};
const H_MN = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const H_DATE = new RegExp(`(?:\\b([Ee]arly|[Mm]id|[Ll]ate|[Aa]round|[Aa]bout|[Bb]y)[- ]+)?\\b(?:(\\d{1,2})(?:\\s*[-\\u2013]\\s*\\d{1,2})?\\s+)?${H_MON}\\b(?:\\s*[-\\u2013]\\s*(?:\\d{1,2}\\s+)?${H_MON}\\b)?(?:,?\\s+(20\\d\\d))?|\\b(20\\d\\d)-(\\d\\d)-(\\d\\d)\\b|\\b([Ee]arly|[Mm]id|[Ll]ate|[Ii]n|[Bb]y|[Dd]uring)\\s+(20\\d\\d)\\b`);
const cap = s => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
function findDate(s, year){
  const m = s.match(H_DATE); if(!m) return null;
  if(m[6]) return {y:+m[6], label:`${+m[8]} ${H_MN[+m[7]-1]}`};
  if(m[10]) return {y:+m[10], label:/^(in|by|during)$/i.test(m[9]) ? '' : cap(m[9]), yearOnly:true};
  const y = m[5] ? +m[5] : year; if(!y) return null;
  const mon = H_MN[H_MI[m[3].slice(0,3).toLowerCase()]];
  const q = m[1] ? cap(m[1]) + ' ' : '';
  const mon2 = m[4] ? '\u2013' + H_MN[H_MI[m[4].slice(0,3).toLowerCase()]] : '';
  return {y, label: m[2] ? `${q}${+m[2]} ${mon}${mon2}` : `${q}${mon}${mon2}`, lead: m.index === 0 && /^\s*:/.test(s.slice(m[0].length)) ? m[0].length : 0};
}
const hEm = s => esc(s).replace(/(\u20B9\s?[\d.,]+(?:\s?(?:lakh|crore|L|Cr|k)\b)?|\b\d+(?:\.\d+)?\s?%)/g, '<b class="num">$1</b>');
function milestones(t){
  let year = null, shown = null;
  const rows = sentences(t).map(s0 => { let s = s0;
    const d = findDate(s, year);
    let when = '';
    if(d && d.lead){ const rest = s.slice(d.lead).replace(/^\s*:\s*/, ''); s = rest.charAt(0).toUpperCase() + rest.slice(1); }
    if(d){ year = d.y; when = (d.label ? esc(d.label) : '') + (d.y !== shown || d.yearOnly ? `<small>${d.y}</small>` : ''); shown = d.y; }
    return `<li class="${d ? '' : 'nodate'}"><span class="when">${when}</span><span class="pin" aria-hidden="true"></span><p>${hEm(s)}</p></li>`;
  });
  return `<ol class="ms">${rows.join('')}</ol>`;
}
function points(t){
  const ss = sentences(t);
  if(ss.length === 1) return `<p class="hone${/^(none|no |not )/i.test(ss[0]) ? ' none' : ''}">${hEm(ss[0])}</p>`;
  return `<ul class="hpts">${ss.map(s => `<li>${hEm(s)}</li>`).join('')}</ul>`;
}
function histHtml(e){
  const n = [['slack','Slack'],['gmail','Gmail'],['calendar','Calendar']].filter(([k]) => e.n[k]).map(([k,l]) => `${e.n[k]} ${l}`);
  const parts = [['story','How it started and key milestones', milestones],['scope','Changes to scope or timeline', points],['feedback','What the client said', points],['outcomes','What happened after delivery', points],['lessons','Challenges and lessons', points]]
    .filter(([k]) => e[k]).map(([k, h, f]) => `<div class="hblock"><h3 class="hist-h">${h}</h3>${f(e[k])}</div>`).join('');
  return `<section class="sect hist-sect" data-edit="p:hist"><h2>How the project went</h2><p class="hist-meta">${e.rev && e.rev.status === 'approved' ? `<span class="draft ok">Reviewed</span>Reviewed by ${esc(e.rev.by || 'a PM')}${e.rev.at ? ' on ' + esc(fmtDate(e.rev.at.slice(0,10))) : ''}. First drafted by AI` : `<span class="draft">AI draft</span>Not yet reviewed by a PM. Drawn`} from ${n.length ? n.join(', ') + ' sources' : 'Slack, Gmail and Calendar'}.</p>${parts}
    ${e.cov ? `<details class="more" style="margin:0 0 14px"><summary>What the draft could and couldn't read</summary><p class="prose quiet">${esc(e.cov)}</p></details>` : ''}</section>`;
}
