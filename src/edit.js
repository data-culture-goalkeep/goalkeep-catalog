/* ---------- live data and editing (runs inside bootCatalog, so it sees DATA, P, O, label, esc, drawList, drawPane, view, sel) ---------- */
const SB = KB.sb, KN = () => SB.schema('knowledge');
const AM = [['organisations','organizations'],['Organisation','Organization'],['organisation','organization'],['Programmes','Programs'],['programmes','programs'],['Programme','Program'],['programme','program'],['enrolment','enrollment'],['Enrolment','Enrollment'],['behaviour','behavior'],['centre','center']];
const am = x => typeof x !== 'string' ? x : AM.reduce((s, [a, b]) => s.split(a).join(b), x).replace(/([a-z])isation/g, '$1ization');
const TERMS = {}; KB.terms.forEach(t => { (TERMS[t.facet] ||= []).push(t); DATA.labels[`${t.facet}:${t.code}`] ||= am(t.label); });
Object.values(TERMS).forEach(a => a.sort((x, y) => x.label.localeCompare(y.label)));

const P_TEXT = {story:'engagement_story', scope:'scope_changes', feedback:'client_feedback', outcomes:'outcomes_reported', lessons:'challenges_lessons'};
const RAW_P = {}, RAW_O = {};
function applyP(p, r){
  RAW_P[p.id] = r;
  p.summary = am(r.summary); p.context = am(r.client_context); p.outcome = r.delivery_outcome;
  p.tags = {...p.tags, domain:r.domains || [], service_line:r.service_lines || [], method:r.methods || [], tool:r.tools || [], beneficiary_group:r.beneficiary_groups || []};
  p.deliverables = (r.key_deliverables || []).map(d => ({t:d.title, ft:d.file_type, id:d.drive_file_id, url:d.url, sl:d.service_line}));
  const e = p.enr || {n:{}};
  Object.entries(P_TEXT).forEach(([k, c]) => { e[k] = am(r[c] || ''); });
  p.review = e.rev = {status:r.review_status, by:r.reviewed_by, at:r.reviewed_at};
  p.enr = Object.keys(P_TEXT).some(k => e[k]) || p.enr ? e : null;
}
function applyO(o, r){
  RAW_O[o.id] = r;
  o.need = am(r.need_summary); o.approach = am(r.approach_summary); o.history = am(r.decision_history);
  o.outputs = r.outputs_proposed || []; o.sl = r.service_lines || []; o.dom = r.domains || []; o.bg = r.beneficiary_groups || []; o.geo = r.geographies || [];
  o.proposals = r.proposal_files || [];
  o.review = {status:r.review_status, by:r.reviewed_by, at:r.reviewed_at};
}
KB.projects.forEach(r => { const p = P[String(r.wms_project_id)]; if(p) applyP(p, r); });
KB.opps.forEach(r => { const o = O[String(r.wms_opportunity_id)]; if(o) applyO(o, r); });
DATA.projects.forEach(p => { p.tags ||= {}; ['domain','service_line','method','tool','beneficiary_group'].forEach(f => p.tags[f] ||= []); p.deliverables ||= []; p.review ||= {}; });
DATA.opps.forEach(o => { ['outputs','sl','dom','bg','geo','proposals'].forEach(f => o[f] ||= []); o.review ||= {}; });

/* field definitions: what each section edits and how */
const PSEL = 'wms_project_id,updated_at,review_status,reviewed_by,reviewed_at,summary,client_context,engagement_story,scope_changes,client_feedback,outcomes_reported,challenges_lessons,domains,service_lines,methods,tools,beneficiary_groups,key_deliverables,delivery_outcome';
const OSEL = 'wms_opportunity_id,updated_at,review_status,reviewed_by,reviewed_at,need_summary,approach_summary,decision_history,outputs_proposed,service_lines,domains,beneficiary_groups,geographies,proposal_files';
const FIELD_LABEL = {summary:'What we did', client_context:'About the client', engagement_story:'Key milestones', scope_changes:'Changes to scope or timeline', client_feedback:'What the client said',
  outcomes_reported:'What happened after delivery', challenges_lessons:'Challenges and lessons', domains:'Domains', service_lines:'Type of work', methods:'Methods', tools:'Tools',
  beneficiary_groups:'Who it served', key_deliverables:'Deliverables', delivery_outcome:'Outcome', review_status:'Review', need_summary:'What they needed',
  approach_summary:'What Goalkeep proposed', decision_history:'How it went', outputs_proposed:'Outputs proposed', geographies:'Geography', proposal_files:'Proposal files'};
const TAGF = {domains:'domain', service_lines:'service_line', methods:'method', tools:'tool', beneficiary_groups:'beneficiary_group'};

/* ---------- small helpers ---------- */
const isP = () => view === 'projects';
const raw = () => isP() ? RAW_P[sel] : RAW_O[sel];
const rec = () => isP() ? P[sel] : O[sel];
function driveIdOf(s){
  s = (s || '').trim(); if(!s) return null;
  const m = s.match(/\/d\/([\w-]{20,})/) || s.match(/[?&]id=([\w-]{20,})/) || s.match(/^([\w-]{25,})$/);
  return m ? m[1] : null;
}
function toast(msg, bad){
  let t = $('#toast'); if(!t){ t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role','status'); document.body.append(t); }
  t.textContent = msg; t.className = bad ? 'bad show' : 'show'; clearTimeout(t._h); t._h = setTimeout(() => t.className = '', bad ? 7000 : 3500);
}
async function save(patch, okMsg){
  const r = raw(); if(!r) return false;
  const tbl = isP() ? 'project_catalog' : 'opportunity', idc = isP() ? 'wms_project_id' : 'wms_opportunity_id';
  const {data, error} = await KN().from(tbl).update(patch).eq(idc, sel).eq('updated_at', r.updated_at).select(isP() ? PSEL : OSEL);
  if(error){ toast(`Couldn't save: ${error.message}`, true); return false; }
  if(!data.length){
    const fresh = await KN().from(tbl).select(isP() ? PSEL : OSEL).eq(idc, sel).single();
    if(fresh.data) (isP() ? applyP : applyO)(rec(), fresh.data);
    drawList(); drawPane();
    toast('Someone else saved this record while you were editing. Their version is shown now; make your change again.', true);
    return false;
  }
  (isP() ? applyP : applyO)(rec(), data[0]);
  drawList(); drawPane(); toast(okMsg || 'Saved');
  return true;
}
const btn = (txt, cls, attrs='') => `<button type="button" class="eb ${cls || ''}" ${attrs}>${txt}</button>`;
const actions = () => `<div class="eactions">${btn('Save changes', 'primary', 'data-act="save"')}${btn('Cancel', '', 'data-act="cancel"')}</div>`;
const ta = (name, lab, val, rows=6) => `<label class="ef"><span>${lab}</span><textarea name="${name}" rows="${rows}">${esc(val || '')}</textarea></label>`;

/* ---------- editors ---------- */
function textEditor(fields){ return fields.map(([c, l, v, rows]) => ta(c, l, v, rows)).join('').replace(fields.length === 1 ? '<span>' : '\u0000', '<span class="sr">') + actions(); }
function tagEditor(facets, cur){
  return facets.map(([col, facet, name]) => { const have = new Set(cur[col] || []); const known = (TERMS[facet] || []).map(t => t.code);
    const extra = [...have].filter(c => !known.includes(c));
    return `<fieldset class="ef tagpick" data-col="${col}"><legend>${name}</legend><div class="chips">${[...known, ...extra].map(c => `<button type="button" class="chip pick" data-code="${esc(c)}" aria-pressed="${have.has(c)}">${esc(label(facet, c))}</button>`).join('')}</div></fieldset>`; }).join('') + actions();
}
function rowsEditor(kind, rows){
  const row = r => kind === 'dels'
    ? `<div class="erow"><input name="t" placeholder="Title" value="${esc(r.t || '')}" aria-label="Title"><input name="link" placeholder="Drive link or web address" value="${esc(r.id ? drive(r.id) : (r.url || ''))}" aria-label="Link"><select name="ft" aria-label="File type"><option value="">Type</option>${(TERMS.file_type || []).map(t => `<option value="${t.code}" ${t.code === r.ft ? 'selected' : ''}>${esc(am(t.label))}</option>`).join('')}</select><input type="hidden" name="sl" value="${esc(r.sl || '')}">${btn('Remove', 'quiet', 'data-act="rm" aria-label="Remove this row"')}</div>`
    : kind === 'props'
    ? `<div class="erow two"><input name="title" placeholder="Title" value="${esc(r.title || '')}" aria-label="Title"><input name="link" placeholder="Drive link" value="${esc(r.drive_file_id ? drive(r.drive_file_id) : '')}" aria-label="Drive link">${btn('Remove', 'quiet', 'data-act="rm" aria-label="Remove this row"')}</div>`
    : `<div class="erow"><input name="name" placeholder="Output" value="${esc(r.name || '')}" aria-label="Output"><input name="type" placeholder="Type, e.g. dashboard" value="${esc(r.type || '')}" aria-label="Type"><input name="notes" placeholder="Notes" value="${esc(r.notes || '')}" aria-label="Notes">${btn('Remove', 'quiet', 'data-act="rm" aria-label="Remove this row"')}</div>`;
  return `<div class="erows" data-kind="${kind}" data-blank="${esc(row({}))}">${rows.map(row).join('')}</div>${btn('Add a row', 'quiet', 'data-act="add"')}${actions()}`;
}
function readRows(box){
  const kind = $('.erows', box).dataset.kind;
  return [...box.querySelectorAll('.erow')].map(el => { const v = n => (el.querySelector(`[name=${n}]`)?.value || '').trim();
    if(kind === 'dels'){ if(!v('t') && !v('link')) return null; const id = driveIdOf(v('link')); return {title:v('t') || null, file_type:v('ft') || null, drive_file_id:id, url:id ? null : (v('link') || null), service_line:v('sl') || null}; }
    if(kind === 'props'){ if(!v('title') && !v('link')) return null; return {title:v('title') || null, drive_file_id:driveIdOf(v('link'))}; }
    if(!v('name')) return null; return {name:v('name'), type:v('type') || null, notes:v('notes') || null};
  }).filter(Boolean);
}

const EDITORS = {
  'p:summary': () => [textEditor([['summary', 'What we did', P[sel].summary, 7]]), box => ({summary: box.querySelector('[name=summary]').value.trim() || null})],
  'p:context': () => [textEditor([['client_context', 'About the client', P[sel].context, 5]]), box => ({client_context: box.querySelector('[name=client_context]').value.trim() || null})],
  'p:hist': () => { const e = P[sel].enr || {}; const f = [['engagement_story','How it started and key milestones',e.story,8],['scope_changes','Changes to scope or timeline',e.scope,4],['client_feedback','What the client said',e.feedback,4],['outcomes_reported','What happened after delivery',e.outcomes,4],['challenges_lessons','Challenges and lessons',e.lessons,4]];
    return [`<p class="ehint">Write one point per sentence. A sentence that mentions a date, like "14 Oct 2026" or "Mar 2022", becomes a milestone.</p>` + textEditor(f), box => Object.fromEntries(f.map(([c]) => [c, box.querySelector(`[name=${c}]`).value.trim() || null]))]; },
  'p:tags': () => { const r = RAW_P[sel]; const fs = [['domains','domain','Domains'],['service_lines','service_line','Type of work'],['methods','method','Methods'],['tools','tool','Tools'],['beneficiary_groups','beneficiary_group','Who it served']];
    return [tagEditor(fs, r), readTags]; },
  'p:dels': () => [rowsEditor('dels', P[sel].deliverables), box => ({key_deliverables: readRows(box)})],
  'o:need': () => [textEditor([['need_summary', 'What they needed', O[sel].need, 6]]), box => ({need_summary: box.querySelector('[name=need_summary]').value.trim() || null})],
  'o:approach': () => [textEditor([['approach_summary', 'What Goalkeep proposed', O[sel].approach, 7]]), box => ({approach_summary: box.querySelector('[name=approach_summary]').value.trim() || null})],
  'o:history': () => [`<p class="ehint">Start each event with its date, like "14 Oct 2026: proposal sent." Each dated event becomes a point on the timeline.</p>` + textEditor([['decision_history', 'How it went', O[sel].history, 12]]), box => ({decision_history: box.querySelector('[name=decision_history]').value.trim() || null})],
  'o:outputs': () => [rowsEditor('outputs', O[sel].outputs), box => ({outputs_proposed: readRows(box)})],
  'o:tags': () => { const r = RAW_O[sel]; const fs = [['domains','domain','Domains'],['service_lines','service_line','Type of work'],['beneficiary_groups','beneficiary_group','Who it served']];
    return [tagEditor(fs, r).replace('<div class="eactions">', `<label class="ef"><span>Geography, separated by commas</span><input name="geo" value="${esc((r.geographies || []).join(', '))}"></label><div class="eactions">`), box => ({...readTags(box), geographies: box.querySelector('[name=geo]').value.split(',').map(s => s.trim()).filter(Boolean)})]; },
  'o:props': () => [rowsEditor('props', O[sel].proposals), box => ({proposal_files: readRows(box)})],
};
function readTags(box){ return Object.fromEntries([...box.querySelectorAll('.tagpick')].map(fs => [fs.dataset.col, [...fs.querySelectorAll('.pick[aria-pressed=true]')].map(b => b.dataset.code)])); }

function openEditor(sect, key){
  const [html, read] = EDITORS[key]();
  const keep = sect.innerHTML, h2el = sect.querySelector('h2')?.cloneNode(true); h2el?.querySelector('.eb')?.remove(); const h2 = h2el ? h2el.outerHTML : '';
  sect.classList.add('editing'); sect.innerHTML = h2 + `<form class="eform" novalidate>${html}</form>`;
  const form = $('.eform', sect);
  const first = form.querySelector('textarea, input:not([type=hidden]), .pick'); if(first) first.focus();
  // What the form held when it opened, to tell whether Cancel or Esc would throw edits away.
  const snap = () => JSON.stringify([[...form.querySelectorAll('input, textarea, select')].map(e => e.type === 'checkbox' ? e.checked : e.value), [...form.querySelectorAll('.pick')].map(b => b.getAttribute('aria-pressed'))]);
  const initial = snap();
  form.addEventListener('click', async ev => {
    const b = ev.target.closest('button'); if(!b) return;
    if(b.classList.contains('pick')) return b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true');
    const act = b.dataset.act;
    if(act === 'cancel'){ if(snap() !== initial && !confirm('Discard your changes to this section?')) return; sect.classList.remove('editing'); sect.innerHTML = keep; decorate(); }
    if(act === 'rm') b.closest('.erow').remove();
    if(act === 'add'){ const box = $('.erows', form); box.insertAdjacentHTML('beforeend', box.dataset.blank); box.lastElementChild.querySelector('input').focus(); }
    if(act === 'save'){ b.disabled = true; b.textContent = 'Saving'; if(!(await save(read(form)))){ b.disabled = false; b.textContent = 'Save changes'; } }
  });
  form.addEventListener('keydown', ev => { if(ev.key === 'Escape'){ form.querySelector('[data-act=cancel]').click(); } });
}

/* ---------- decorate the open record: edit buttons, review bar, outcome, history ---------- */
function decorate(){
  const pane = $('#pane'); if(!pane || !sel || !rec() || !raw()) return;
  pane.querySelectorAll('[data-edit]').forEach(sect => {
    const h2 = sect.querySelector('h2'); if(!h2 || h2.querySelector('.eb')) return;
    h2.classList.add('eh'); h2.insertAdjacentHTML('beforeend', btn('Edit', 'quiet small', `aria-label="Edit ${esc(h2.textContent)}"`));
    h2.querySelector('.eb').addEventListener('click', () => openEditor(sect, sect.dataset.edit));
  });
  const art = $('.dossier', pane); if(!art || $('.revbar', art)) return;
  const rv = rec().review || {}, ok = rv.status === 'approved';
  art.insertAdjacentHTML('afterbegin', `<div class="revbar ${ok ? 'ok' : ''}"><span>${ok ? `Reviewed by ${esc(rv.by || 'a PM')}${rv.at ? ' on ' + esc(fmtDate(rv.at.slice(0,10))) : ''}` : 'AI draft, not yet reviewed by a PM'}</span>${btn(ok ? 'Mark as not reviewed' : 'Mark as reviewed', ok ? 'quiet' : 'primary', 'data-act="review"')}</div>`);
  $('.revbar [data-act=review]', art).addEventListener('click', e => { e.target.disabled = true; save({review_status: ok ? 'ai_draft' : 'approved'}, ok ? 'Marked as not reviewed' : 'Marked as reviewed'); });
  if(isP()){
    const dd = [...art.querySelectorAll('.facts div')].find(d => d.querySelector('dt')?.textContent === 'Outcome')?.querySelector('dd');
    if(dd){ dd.insertAdjacentHTML('beforeend', `<label class="sr" for="outsel">Change outcome</label><select id="outsel" class="mini"><option value="">Change</option>${Object.entries(OUTCOME).map(([v,l]) => `<option value="${v}">${l}</option>`).join('')}</select>`);
      $('#outsel', dd).addEventListener('change', e => { if(e.target.value && e.target.value !== RAW_P[sel].delivery_outcome) save({delivery_outcome: e.target.value}, 'Outcome changed'); }); }
  }
  art.insertAdjacentHTML('beforeend', `<details class="more elog"><summary>Edit history</summary><div class="elog-body"><p class="quiet">Loading</p></div></details>`);
  $('.elog', art).addEventListener('toggle', e => { if(e.target.open) loadLog(e.target); });
}
const short = (v, f) => { if(v == null || v === '') return 'empty'; if(f === 'delivery_outcome') return OUTCOME[v] || v; if(Array.isArray(v)) return v.length ? v.map(x => typeof x === 'object' ? (x.title || x.name || 'item') : (TAGF[f] ? label(TAGF[f], x) : label('o', x))).join(', ') : 'none'; const s = String(v); return s.length > 180 ? s.slice(0, 180) + '…' : s; };
async function loadLog(det){
  const body = $('.elog-body', det), tbl = isP() ? 'project_catalog' : 'opportunity', id = sel;
  const {data, error} = await KN().from('edit_log').select('id,field,old_value,new_value,edited_by,edited_at').eq('table_name', tbl).eq('record_id', id).order('edited_at', {ascending:false}).limit(60);
  if(error){ body.innerHTML = `<p class="quiet">Couldn't load the history: ${esc(error.message)}</p>`; return; }
  if(!data.length){ body.innerHTML = `<p class="quiet">No edits yet. Changes made here are listed with who made them and when.</p>`; return; }
  body.innerHTML = `<ol class="loglist">${data.map(l => `<li><div class="lh"><b>${esc(FIELD_LABEL[l.field] || l.field)}</b><span>${esc(l.edited_by)}, ${esc(new Date(l.edited_at).toLocaleString('en-IN', {day:'numeric', month:'short', year:'numeric', hour:'numeric', minute:'2-digit'}))}</span></div>
    ${l.field === 'review_status' ? `<p class="lv">${l.new_value === 'approved' ? 'Marked as reviewed' : 'Marked as not reviewed'}</p>` : `<p class="lv"><span class="was">Before:</span> ${esc(short(l.old_value, l.field))}</p><p class="lv"><span class="was">After:</span> ${esc(short(l.new_value, l.field))}</p>${btn('Restore the earlier version', 'quiet small', `data-restore="${l.id}"`)}`}</li>`).join('')}</ol>`;
  body.querySelectorAll('[data-restore]').forEach(b => b.addEventListener('click', () => { const l = data.find(x => String(x.id) === b.dataset.restore); if(confirm(`Restore "${FIELD_LABEL[l.field] || l.field}" to the version from before this edit?`)) save({[l.field]: l.old_value}, 'Earlier version restored'); }));
}
const _drawPane = drawPane;
drawPane = function(){ _drawPane(); decorate(); };
