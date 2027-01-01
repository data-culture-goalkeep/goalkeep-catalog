/* ---------- Deliverables and Review list tabs (run inside bootCatalog: sees DATA, P, O, KN, esc, toast, view, sel) ---------- */
const T_PAGE = 50;
const fmtMonth = d => d ? new Date(d + 'T00:00:00').toLocaleDateString('en-GB', {month: 'short', year: 'numeric'}) : '';
const fmtDay = d => d ? new Date(d).toLocaleDateString('en-GB', {day: 'numeric', month: 'short', year: 'numeric'}) : '';
const driveUrl = id => `https://drive.google.com/file/d/${encodeURIComponent(id)}/view`;
const pname = id => { const p = P[String(id)]; if(p) return [p.name, p.client];
  const n = (DATA.pmap || {})[String(id)]; return n && n[0] ? [n[0], n[1]] : [`Project ${id}`, '']; };
const opt = (v, label, cur) => `<option value="${esc(v)}"${String(cur) === String(v) ? ' selected' : ''}>${esc(label)}</option>`;
const ICON_FILE = '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/></svg>';

/* Shared: a sortable, paged table with filter chips, "Showing X of Y" and phone cards. */
function chipsHtml(chips){
  return chips.map(([k, label]) => `<button type="button" class="fchip" data-clear="${esc(k)}" aria-label="Remove filter ${esc(label)}">${esc(label)} <span aria-hidden="true">×</span></button>`).join('');
}
function pagerHtml(page, total){
  const pages = Math.max(1, Math.ceil(total / T_PAGE)); if(pages === 1) return '';
  const from = page * T_PAGE + 1, to = Math.min(total, (page + 1) * T_PAGE);
  return `<nav class="pager" aria-label="Pages"><button type="button" class="eb" data-page="${page - 1}" ${page === 0 ? 'disabled' : ''}>Previous</button><span>${from}–${to} of ${total}</span><button type="button" class="eb" data-page="${page + 1}" ${page >= pages - 1 ? 'disabled' : ''}>Next</button></nav>`;
}
function thSort(key, label, s, cls = ''){
  const on = s.sort === key, dir = on ? (s.dir === 'asc' ? 'ascending' : 'descending') : 'none';
  return `<th scope="col" class="${cls}" aria-sort="${dir}"><button type="button" class="sorth" data-sort="${key}">${esc(label)}<span class="arr" aria-hidden="true">${on ? (s.dir === 'asc' ? '↑' : '↓') : '↕'}</span></button></th>`;
}
/* Whole rows open their record (the IDS pattern); links, buttons and checkboxes inside keep their own action. */
function rowLinks(body, onRow){
  body.querySelectorAll('tbody tr').forEach(tr => {
    if(!tr.dataset.go && !onRow) return; tr.classList.add('clickable');
    tr.addEventListener('click', e => { if(e.target.closest('a, button, input, label, select')) return; if(onRow) onRow(tr); else location.hash = tr.dataset.go; });
  });
}
const cmp = (a, b) => (a ?? '') === (b ?? '') ? 0 : (a ?? '') === '' ? 1 : (b ?? '') === '' ? -1 : String(a).localeCompare(String(b), 'en', {numeric: true});

/* ================= Deliverables ================= */
const DFACETS = [['type', 'Deliverable type', r => [r.type], v => v], ['sl', 'Type of work', r => r.sl, v => label('service_line', v)], ['dom', 'Domains', r => r.dom, v => label('domain', v)],
  ['meth', 'Methods', r => r.meth, v => label('method', v)], ['fy', 'Year', r => r.fy ? [r.fy] : [], v => v], ['phase', 'Phase', r => r.phase ? [r.phase] : [], v => v]];
const DL = {rows: null, loading: false, error: null, s: {tags: {}, q: '', project: '', type: '', fy: '', phase: '', delivered: '', file: '', domain: '', origin: '', sort: 'project', dir: 'asc', page: 0}};
const DELIVERED = {yes: 'Yes', partly: 'Partly', no: 'No', unknown: 'Unknown'};
// Who added a deliverable's link: staff in the work management system, or Claude (Drive indexing, or matching to the catalog).
const ORIGIN = {wms: 'Staff, in WMS', drive_index: 'Claude, from the Drive folder', catalog_match: 'Claude, from the catalog', drive_search: "Claude, searching the project's Drive"};
async function loadDeliverables(){
  DL.loading = true; DL.error = null;
  try {
    const rows = []; let from = 0;
    for(;;){ const {data, error} = await KN().from('deliverable').select('id,wms_project_id,name,sequence,deliverable_type,phase,plan_status,planned_start,actual_start,planned_end,actual_end,output_link,drive_file_id,delivered,notes,link_origin,link_note,link_added_at,description,takeaways,description_source').order('id').range(from, from + 999);
      if(error) throw error; rows.push(...data); if(data.length < 1000) break; from += 1000; }
    DL.rows = rows.map(r => { const [n, c] = pname(r.wms_project_id); const when = r.actual_end || r.planned_end || '', start = r.actual_start || r.planned_start || '';
      return {...r, name: am(r.name || 'Untitled'), pn: am(n), client: c || '', when, start, seq: r.sequence, fy: fy(when), type: r.deliverable_type || 'Type not recorded',
        phase: r.phase && r.phase !== 'N/A' ? r.phase : '', href: r.output_link || (r.drive_file_id ? driveUrl(r.drive_file_id) : ''),
        dom: (P[String(r.wms_project_id)]?.tags?.domain) || [], sl: (P[String(r.wms_project_id)]?.tags?.service_line) || [], meth: (P[String(r.wms_project_id)]?.tags?.method) || [], dl: r.delivered || 'unknown', origin: r.link_origin || (r.output_link ? 'wms' : (r.drive_file_id ? 'drive_index' : ''))}; });
  } catch(e){ DL.error = e.message || String(e); }
  DL.loading = false;
}
function dlFiltered(noTags){
  const s = DL.s, q = s.q.trim().toLowerCase();
  const out = DL.rows.filter(r => (noTags || facetPass(r, DFACETS, s.tags)) && (!q || `${r.name} ${r.pn} ${r.client} ${r.type}`.toLowerCase().includes(q)) && (!s.project || String(r.wms_project_id) === s.project)
    && (!s.type || r.type === s.type) && (!s.fy || r.fy === s.fy) && (!s.phase || r.phase === s.phase) && (!s.delivered || r.dl === s.delivered)
    && (!s.file || (s.file === 'yes') === !!r.href) && (!s.domain || r.dom.includes(s.domain)) && (!s.origin || r.origin === s.origin));
  const key = {name: r => r.name, project: r => r.pn + ' ' + r.client, seq: r => r.seq ?? 9999, type: r => r.type, phase: r => r.phase, start: r => r.start, when: r => r.when, delivered: r => ['yes','partly','no','unknown'].indexOf(r.dl)}[s.sort];
  // Within a project, deliverables keep their plan order.
  out.sort((a, b) => { const v = typeof key(a) === 'number' ? key(a) - key(b) : cmp(key(a), key(b)); return (s.dir === 'asc' ? v : -v) || (a.wms_project_id - b.wms_project_id) || ((a.seq ?? 9999) - (b.seq ?? 9999)) || a.id - b.id; });
  return out;
}
function renderDeliverables(main){
  if(!DL.rows){
    main.innerHTML = `<div class="tview"><div class="thead-row"><h1 class="tv-title">Deliverables</h1></div><div class="skel" aria-busy="true" aria-label="Loading deliverables">${'<i></i>'.repeat(10)}</div></div>`;
    if(!DL.loading) loadDeliverables().then(() => { if(view === 'deliverables') renderDeliverables($('#main')); });
    return;
  }
  if(DL.error){ main.innerHTML = `<div class="tview"><h1 class="tv-title">Deliverables</h1><p class="tv-err">The deliverables didn't load: ${esc(DL.error)}</p><button type="button" class="eb" id="dlRetry">Try again</button></div>`;
    $('#dlRetry').addEventListener('click', () => { DL.rows = null; renderDeliverables(main); }); return; }
  const s = DL.s, R = DL.rows;
  const uniq = f => [...new Set(R.map(f).filter(Boolean))];
  const projects = uniq(r => String(r.wms_project_id)).map(id => [id, pname(id)]).sort((a, b) => (a[1][1] + a[1][0]).localeCompare(b[1][1] + b[1][0]));
  const types = uniq(r => r.type).sort(), fys = uniq(r => r.fy).sort().reverse(), phases = ['Design', 'Build', 'Execute', 'Adopt'].filter(p => R.some(r => r.phase === p));
  const doms = [...new Set(R.flatMap(r => r.dom))].sort((a, b) => label('domain', a).localeCompare(label('domain', b)));
  main.innerHTML = `<div class="tview">
  <div class="thead-row"><div><h1 class="tv-title">Deliverables</h1><p class="tv-sub">Every deliverable planned or found across ${projects.length} projects, from the work management system and project folders. ${R.filter(r => r.href).length} link to a file.</p></div></div>
  <div class="fbar" role="search">
    <label class="fsearch"><span class="sr">Search deliverables</span><input type="search" id="dlQ" placeholder="Search by deliverable, project or client" value="${esc(s.q)}"></label>
    <label><span>Project</span><select data-f="project"><option value="">Any project</option>${projects.map(([id, [n, c]]) => opt(id, c ? `${c}: ${n}` : n, s.project)).join('')}</select></label>
    <label><span>Type</span><select data-f="type"><option value="">Any type</option>${types.map(t => opt(t, t, s.type)).join('')}</select></label>
    <label><span>Year</span><select data-f="fy"><option value="">Any year</option>${fys.map(f => opt(f, f, s.fy)).join('')}</select></label>
    <label><span>Phase</span><select data-f="phase"><option value="">Any phase</option>${phases.map(p => opt(p, p, s.phase)).join('')}</select></label>
    <label><span>Delivered</span><select data-f="delivered"><option value="">Any</option>${Object.entries(DELIVERED).map(([k, v]) => opt(k, v, s.delivered)).join('')}</select></label>
    <label><span>File</span><select data-f="file"><option value="">With or without</option>${opt('yes', 'Has a file', s.file)}${opt('no', 'No file yet', s.file)}</select></label>
    <label><span>Link added by</span><select data-f="origin"><option value="">Anyone</option>${Object.entries(ORIGIN).map(([k, v]) => opt(k, v, s.origin)).join('')}</select></label>
    <label><span>Domain</span><select data-f="domain"><option value="">Any domain</option>${doms.map(d => opt(d, label('domain', d), s.domain)).join('')}</select></label>
  </div>
  <div id="dlFacets"></div>
  <div class="fsum" id="dlSum"></div>
  <div id="dlBody"></div></div>
  <div class="drawer-back" id="dlBack" hidden></div><aside class="drawer" id="dlDrawer" role="dialog" aria-modal="true" aria-labelledby="dlDH" hidden></aside>`;
  $('#dlQ').addEventListener('input', e => { s.q = e.target.value; s.page = 0; drawDeliverables(); });
  main.querySelectorAll('select[data-f]').forEach(el => el.addEventListener('change', () => { s[el.dataset.f] = el.value; s.page = 0; drawDeliverables(); }));
  drawDeliverables();
}
function drawDeliverables(){
  const s = DL.s, rows = dlFiltered(), total = DL.rows.length;
  const name = {project: v => { const [n, c] = pname(v); return c || n; }, type: v => v, fy: v => v, phase: v => v, delivered: v => DELIVERED[v], file: v => v === 'yes' ? 'Has a file' : 'No file yet', domain: v => label('domain', v), origin: v => ORIGIN[v]};
  const FL = {project: 'Project', type: 'Type', fy: 'Year', phase: 'Phase', delivered: 'Delivered', file: 'File', domain: 'Domain', origin: 'Link added by'};
  const chips = Object.keys(FL).filter(k => s[k]).map(k => [k, `${FL[k]}: ${name[k](s[k])}`]);
  if(s.q.trim()) chips.unshift(['q', `Search: ${s.q.trim()}`]);
  chips.push(...tagChips(DFACETS, s.tags));
  const fx = $('#dlFacets'); fx.innerHTML = facetPanel('d', DFACETS, s.tags, dlFiltered(true), FACET_MORE['d:open']); bindFacets(fx, 'd', s.tags, () => { s.page = 0; drawDeliverables(); });
  $('#dlSum').innerHTML = `<span class="count" aria-live="polite">Showing ${rows.length.toLocaleString('en-IN')} of ${total.toLocaleString('en-IN')}</span>${chipsHtml(chips)}${chips.length ? '<button type="button" class="linkbtn" data-clear="*">Reset all</button>' : ''}`;
  $('#dlSum').querySelectorAll('[data-clear]').forEach(b => b.addEventListener('click', () => { const k = b.dataset.clear;
    if(k === '*') Object.assign(s, {q: '', project: '', type: '', fy: '', phase: '', delivered: '', file: '', domain: '', origin: '', tags: {}}); else if(k.startsWith('tag:')) clearTagChip(s.tags, k); else s[k] = ''; s.page = 0; renderDeliverables($('#main')); }));
  const body = $('#dlBody');
  if(!rows.length){ body.innerHTML = `<div class="tempty"><p>No deliverables match these filters.</p><button type="button" class="eb" data-clear="*">Clear filters</button></div>`;
    body.querySelector('[data-clear]').addEventListener('click', () => { Object.assign(s, {q: '', project: '', type: '', fy: '', phase: '', delivered: '', file: '', domain: '', origin: '', tags: {}}); renderDeliverables($('#main')); }); return; }
  s.page = Math.min(s.page, Math.ceil(rows.length / T_PAGE) - 1);
  const pg = rows.slice(s.page * T_PAGE, (s.page + 1) * T_PAGE);
  const fileLink = r => r.href ? `${r.origin && r.origin !== 'wms' ? `<span class="byai" title="Link added by ${esc(ORIGIN[r.origin])}${r.link_note ? `. ${esc(r.link_note)}` : ''}">AI</span>` : ''}<a class="flink" href="${esc(r.href)}" target="_blank" rel="noopener" aria-label="Open the file for ${esc(r.name)} (link added by ${esc(ORIGIN[r.origin] || 'staff')})" title="Open the file. Link added by ${esc(ORIGIN[r.origin] || 'staff')}">${ICON_FILE}</a>` : '';
  const proj = r => P[String(r.wms_project_id)] ? `<a href="#/projects/${r.wms_project_id}" class="plink">${esc(r.pn)}</a>` : esc(r.pn);
  const projT = r => r.client && r.client !== r.pn ? `${r.pn} (${r.client})` : r.pn;
  body.innerHTML = `<table class="dtable dl"><thead><tr>${thSort('project', 'Project', s)}${thSort('seq', '#', s, 'num')}${thSort('name', 'Deliverable', s)}${thSort('type', 'Type', s)}${thSort('phase', 'Phase', s)}${thSort('start', 'Start', s, 'num')}${thSort('when', 'Finished', s, 'num')}${thSort('delivered', 'Delivered', s)}</tr></thead>
    <tbody>${pg.map(r => `<tr data-id="${r.id}" class="${DL.open === r.id ? 'sel' : ''}"><td title="${esc(projT(r))}">${proj(r)}${r.client && r.client !== r.pn ? `<span class="quiet"> · ${esc(r.client)}</span>` : ''}</td><td class="num">${r.seq ?? '<span class="quiet">—</span>'}</td><td class="c-name"><div><span class="tname" title="${esc(r.name)}">${esc(r.name)}</span>${fileLink(r)}</div></td><td title="${esc(r.type)}">${esc(r.type)}</td><td>${esc(r.phase) || '<span class="quiet">—</span>'}</td><td class="num">${r.start ? fmtMonth(r.start) : '<span class="quiet">—</span>'}</td><td class="num" title="${esc(r.fy)}">${r.when ? fmtMonth(r.when) : '<span class="quiet">—</span>'}</td><td><span class="badge dl-${r.dl}">${DELIVERED[r.dl]}</span></td></tr>`).join('')}</tbody></table>
    <ul class="tcards">${pg.map(r => `<li><div class="tc-top"><button type="button" class="rowopen" data-dopen="${r.id}"><b>${r.seq != null ? `${r.seq}. ` : ''}${esc(r.name)}</b></button>${fileLink(r)}</div><div class="tc-meta">${proj(r)}${r.client && r.client !== r.pn ? ` · ${esc(r.client)}` : ''}</div><div class="tc-meta">${esc(r.type)}${r.phase ? ` · ${esc(r.phase)}` : ''}${r.start || r.when ? ` · ${r.start ? fmtMonth(r.start) : '?'} to ${r.when ? fmtMonth(r.when) : '?'}` : ''} <span class="badge dl-${r.dl}">${DELIVERED[r.dl]}</span></div></li>`).join('')}</ul>
    ${pagerHtml(s.page, rows.length)}`;
  rowLinks(body, tr => openDeliverable(+tr.dataset.id));
  body.querySelectorAll('.tcards [data-dopen]').forEach(b => b.addEventListener('click', () => openDeliverable(+b.dataset.dopen)));
  body.querySelectorAll('[data-sort]').forEach(b => b.addEventListener('click', () => { const k = b.dataset.sort; s.dir = s.sort === k && s.dir === 'asc' ? 'desc' : 'asc'; s.sort = k; s.page = 0; drawDeliverables(); }));
  body.querySelectorAll('[data-page]').forEach(b => b.addEventListener('click', () => { s.page = +b.dataset.page; drawDeliverables(); $('#dlSum').scrollIntoView({block: 'start'}); }));
}

/* The deliverable's panel: everything recorded about it, with the project one click away. */
function keepFocusIn(d, close){
  return e => {
    if(e.key === 'Escape') return close();
    if(e.key !== 'Tab') return;
    const f = [...d.querySelectorAll('a[href], button:not([disabled]), input, select, textarea')].filter(x => x.offsetParent !== null);
    if(!f.length) return; const first = f[0], last = f[f.length - 1];
    if(e.shiftKey && document.activeElement === first){ e.preventDefault(); last.focus(); } else if(!e.shiftKey && document.activeElement === last){ e.preventDefault(); first.focus(); }
  };
}
function openDeliverable(id){
  const r = DL.rows.find(x => x.id === id); if(!r) return;
  DL.open = id; drawDeliverables();
  const d = $('#dlDrawer'), back = $('#dlBack'), p = P[String(r.wms_project_id)];
  const sibs = DL.rows.filter(x => x.wms_project_id === r.wms_project_id).sort((a, b) => (a.seq ?? 9999) - (b.seq ?? 9999) || a.id - b.id);
  const kv = (k, v) => v ? `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>` : '';
  const range = (a, b) => a && b ? `${esc(fmtMonth(a))} to ${esc(fmtMonth(b))}` : esc(fmtMonth(a || b));
  const planned = range(r.planned_start, r.planned_end), actual = range(r.actual_start, r.actual_end);
  const takes = Array.isArray(r.takeaways) ? r.takeaways.filter(Boolean) : [];
  const file = r.href ? srow(r.href, r.output_link && !r.drive_file_id ? 'Open the output' : 'Open the file', `${ORIGIN[r.origin] ? `Link added by ${ORIGIN[r.origin]}` : 'Link'}${r.link_note ? ` · ${r.link_note}` : ''}`, 'file') : '';
  d.innerHTML = `<div class="dr-head"><div><p class="dr-kicker">Deliverable ${sibs.indexOf(r) + 1} of ${sibs.length} in this project · ${esc(r.type)}</p><h2 id="dlDH">${esc(r.name)}</h2>
      <p class="dr-place">${p ? `<a class="plink" href="#/projects/${r.wms_project_id}">${esc(r.pn)}</a>` : esc(r.pn)}${r.client && r.client !== r.pn ? ` · ${esc(r.client)}` : ''}</p></div><button type="button" class="eb" id="dlX" aria-label="Close">Close</button></div>
    <div class="dr-body">
      <section><h3>What was produced</h3>${r.description ? `<p>${esc(am(r.description))}</p>${r.description_source === 'name_only' ? '<p class="tsub">Written from the deliverable name; no file was found.</p>' : r.description_source === 'file' ? '<p class="tsub">Summarised by Claude from the file.</p>' : ''}` : '<p class="quiet">No description yet.</p>'}</section>
      ${takes.length ? `<section><h3>Key takeaways</h3><ul class="evlist">${takes.map(t => `<li>${esc(am(String(t)))}</li>`).join('')}</ul></section>` : ''}
      <section><h3>File</h3>${file ? `<div class="srows">${file}</div>` : '<p class="quiet">No file is linked yet.</p>'}${p && p.folder ? `<div class="srows drfolder">${srow(p.folder, 'Project folder', 'Google Drive · everything for this project', 'folder')}</div>` : ''}</section>
      <section><h3>Details</h3><dl class="kvs">${kv('Client', esc(r.client))}${kv('Project', p ? `<a href="#/projects/${r.wms_project_id}">${esc(r.pn)}</a>` : esc(r.pn))}${kv('Type', esc(r.type))}${kv('Phase', esc(r.phase))}
        ${kv('Planned', planned)}${kv('Actual', actual)}${kv('Delivered', esc(DELIVERED[r.dl]))}${kv('Plan status', esc(r.plan_status || ''))}${kv('Year', esc(r.fy || ''))}
        ${kv('Domains', esc((r.dom || []).map(x => label('domain', x)).join(', ')))}</dl></section>
      ${r.notes ? `<section><h3>Notes from the work management system</h3><p>${esc(am(r.notes))}</p></section>` : ''}
      ${sibs.length > 1 ? `<section><h3>Other deliverables in this project</h3><ol class="evlist">${sibs.map(x => x.id === r.id ? `<li><b>${esc(x.name)}</b></li>` : `<li><button type="button" class="linkbtn" data-sib="${x.id}">${esc(x.name)}</button>${x.href ? ' <span class="quiet">· has a file</span>' : ''}</li>`).join('')}</ol></section>` : ''}
    </div>`;
  d.hidden = back.hidden = false; document.body.classList.add('drawer-open');
  const close = () => { d.hidden = back.hidden = true; document.body.classList.remove('drawer-open'); DL.open = null; document.removeEventListener('keydown', onKey); drawDeliverables(); document.querySelector(`.dl tr[data-id="${id}"]`)?.focus(); };
  const onKey = keepFocusIn(d, close);
  document.addEventListener('keydown', onKey);
  $('#dlX').addEventListener('click', close); back.onclick = close;
  d.querySelectorAll('a[href^="#/"]').forEach(a => a.addEventListener('click', () => { d.hidden = back.hidden = true; document.body.classList.remove('drawer-open'); DL.open = null; document.removeEventListener('keydown', onKey); }));
  d.querySelectorAll('[data-sib]').forEach(b => b.addEventListener('click', () => { document.removeEventListener('keydown', onKey); openDeliverable(+b.dataset.sib); }));
  markTerm(d.querySelector('.dr-body').parentElement, DL.s.q);
  $('#dlX').focus();
}

/* ================= Review list ================= */
const GROUPS = [
  ['security', 'Data security', 'Exposed passwords and keys, and files with personal data to keep or delete under the DPDP Act.', ['credential_exposure', 'personal_data']],
  ['drive', 'Drive tidy-up', 'Folders to fix and files to find.', ['folder_hygiene', 'locate_file']],
  ['catalog', 'Catalog accuracy', 'Gaps to fill, facts and tags to check, and conflicts between sources.', ['fill_gap', 'validate_fact', 'resolve_conflict', 'validate_tag', 'taxonomy_change']]];
const ITYPE = {credential_exposure: 'Exposed credential', personal_data: 'Personal data', folder_hygiene: 'Folder hygiene', locate_file: 'Find a file', fill_gap: 'Fill a gap',
  validate_fact: 'Check a fact', resolve_conflict: 'Resolve a conflict', validate_tag: 'Check a tag', taxonomy_change: 'Taxonomy change'};
const ROLE = {pm: 'PM', manager: 'Manager', analyst: 'Analyst', any: 'Anyone'};
const STATUS = {open: 'Open', in_progress: 'In progress', done: 'Done', wont_fix: "Won't fix"};
const stOf = s => ({answered: 'done', applied: 'done', dismissed: 'wont_fix'}[s] || s);
const groupOf = t => (GROUPS.find(g => g[3].includes(t)) || GROUPS[2])[0];
const normEmail = e => { const [u, d] = String(e || '').toLowerCase().split('@'); return u && d ? `${u}@${/^goalkeep\.(net|org)$/.test(d) ? 'goalkeep' : d}` : ''; };
const RV = {rows: null, team: [], me: null, loading: false, error: null, picked: new Set(),
  s: {mine: true, group: '', type: '', project: '', role: '', who: '', status: 'not_done', q: '', sort: 'group', dir: 'asc', page: 0}};
async function loadReview(){
  RV.loading = true; RV.error = null;
  try {
    const rows = []; let from = 0;
    for(;;){ const {data, error} = await KN().from('review_item').select('id,wms_project_id,item_type,field,question,ai_suggestion,evidence,assigned_role,status,answer,answered_by,assigned_to_id,note,updated_at,updated_by,created_at').order('id').range(from, from + 999);
      if(error) throw error; rows.push(...data); if(data.length < 1000) break; from += 1000; }
    const {data: team, error: te} = await KN().from('team_member').select('id,name,known_as,email,is_active').order('name'); if(te) throw te;
    RV.team = team; RV.me = team.find(t => t.email && normEmail(t.email) === normEmail(KB.email)) || null;
    RV.rows = rows.map(rvShape);
    if(!RV.me) RV.s.mine = false;  // "Assigned to me" is the default view, for people in the team directory
  } catch(e){ RV.error = e.message || String(e); }
  RV.loading = false;
}
function rvShape(r){
  const m = /^opportunity (\d+):\s*(.*)$/.exec(r.field || ''); const oid = m ? m[1] : null, o = oid ? O[oid] : null;
  let where, client = '';
  if(r.wms_project_id){ const [n, c] = pname(r.wms_project_id); where = am(n); client = c || ''; }
  else if(o){ where = o.name; client = o.org || ''; } else where = oid ? `Opportunity ${oid}` : 'Across the KMS';
  return {...r, g: groupOf(r.item_type), st: stOf(r.status), where, client, oid, q1: am(r.question || ''), dpdp: r.field === 'dpdp_decision'};
}
const memberName = id => { const t = RV.team.find(x => x.id === id); return t ? t.name : ''; };
function rvFiltered(noGroup){
  const s = RV.s, q = s.q.trim().toLowerCase();
  const out = RV.rows.filter(r => (!s.mine || (RV.me && r.assigned_to_id === RV.me.id)) && (noGroup || !s.group || r.g === s.group) && (!s.type || r.item_type === s.type)
    && (!s.project || (s.project.startsWith('o') ? r.oid === s.project.slice(1) : String(r.wms_project_id) === s.project))
    && (!s.role || r.assigned_role === s.role) && (!s.who || (s.who === 'none' ? !r.assigned_to_id : String(r.assigned_to_id) === s.who))
    && (!s.status || (s.status === 'not_done' ? ['open', 'in_progress'].includes(r.st) : r.st === s.status))
    && (!q || `${r.q1} ${r.where} ${r.client} ${ITYPE[r.item_type]}`.toLowerCase().includes(q)));
  const gi = g => GROUPS.findIndex(x => x[0] === g);
  const key = {group: r => `${gi(r.g)}${r.dpdp ? 0 : 1}${r.where}`, what: r => r.q1, where: r => r.client + r.where, who: r => memberName(r.assigned_to_id), status: r => Object.keys(STATUS).indexOf(r.st)}[s.sort];
  out.sort((a, b) => { const ka = key(a), kb = key(b); const v = typeof ka === 'number' ? ka - kb : cmp(ka, kb); return (s.dir === 'asc' ? v : -v) || a.id - b.id; });
  return out;
}
function renderReview(main){
  if(!RV.rows){
    main.innerHTML = `<div class="tview"><div class="thead-row"><h1 class="tv-title">Review list</h1></div><div class="skel" aria-busy="true" aria-label="Loading the review list">${'<i></i>'.repeat(10)}</div></div>`;
    if(!RV.loading) loadReview().then(() => { if(view === 'review') renderReview($('#main')); });
    return;
  }
  if(RV.error){ main.innerHTML = `<div class="tview"><h1 class="tv-title">Review list</h1><p class="tv-err">The review list didn't load: ${esc(RV.error)}</p><button type="button" class="eb" id="rvRetry">Try again</button></div>`;
    $('#rvRetry').addEventListener('click', () => { RV.rows = null; renderReview(main); }); return; }
  const s = RV.s, R = RV.rows, open = r => ['open', 'in_progress'].includes(r.st);
  const mineN = RV.me ? R.filter(r => r.assigned_to_id === RV.me.id && open(r)).length : 0;
  const places = new Map(); R.forEach(r => { const k = r.wms_project_id ? String(r.wms_project_id) : r.oid ? 'o' + r.oid : null; if(k && !places.has(k)) places.set(k, (r.client ? r.client + ': ' : '') + r.where); });
  const active = RV.team.filter(t => t.is_active);
  main.innerHTML = `<div class="tview">
  <div class="thead-row"><div><h1 class="tv-title">Review list</h1><p class="tv-sub">Clean-up work found while cataloging: data security first, then Drive, then the catalog itself. Project items start with the project's manager.</p></div>
    <div class="seg" role="group" aria-label="Whose items"><button type="button" data-mine="0" aria-pressed="${!s.mine}">All items</button><button type="button" data-mine="1" aria-pressed="${s.mine}" ${RV.me ? '' : 'disabled title="Your email is not in the team directory"'}>Assigned to me (${mineN})</button></div></div>
  ${RV.me ? '' : `<p class="tv-note">${esc(KB.email)} isn't in the team directory yet, so "Assigned to me" is off. Ask the KMS admin to add you.</p>`}
  <div class="gstrip" id="rvCards"></div>
  <div class="fbar" role="search">
    <label class="fsearch"><span class="sr">Search the review list</span><input type="search" id="rvQ" placeholder="Search what to do, project or client" value="${esc(s.q)}"></label>
    <label><span>Item type</span><select data-f="type"><option value="">Any type</option>${GROUPS.map(([, name, , types]) => `<optgroup label="${esc(name)}">${types.map(t => opt(t, ITYPE[t], s.type)).join('')}</optgroup>`).join('')}</select></label>
    <label><span>Project</span><select data-f="project"><option value="">Any project or opportunity</option>${[...places].sort((a, b) => a[1].localeCompare(b[1])).map(([k, v]) => opt(k, v, s.project)).join('')}</select></label>
    <label><span>Suggested owner</span><select data-f="role"><option value="">Any role</option>${Object.entries(ROLE).map(([k, v]) => opt(k, v, s.role)).join('')}</select></label>
    <label><span>Assigned to</span><select data-f="who"><option value="">Anyone</option>${opt('none', 'Not assigned', s.who)}${active.map(t => opt(t.id, t.name, s.who)).join('')}</select></label>
    <label><span>Status</span><select data-f="status">${opt('not_done', 'Open or in progress', s.status)}${Object.entries(STATUS).map(([k, v]) => opt(k, v, s.status)).join('')}${opt('', 'Any status', s.status)}</select></label>
  </div>
  <div class="fsum" id="rvSum"></div>
  <div class="bulkbar" id="rvBulk" role="region" aria-label="Selected items" hidden></div>
  <div id="rvBody"></div></div>
  <div class="drawer-back" id="rvBack" hidden></div><aside class="drawer" id="rvDrawer" role="dialog" aria-modal="true" aria-labelledby="rvDH" hidden></aside>`;
  const reset = () => { s.page = 0; if(RV.picked.size){ RV.picked.clear(); toast('Selection cleared because the filters changed.'); } };
  main.querySelectorAll('[data-mine]').forEach(b => b.addEventListener('click', () => { s.mine = b.dataset.mine === '1'; reset(); renderReview(main); }));
  $('#rvQ').addEventListener('input', e => { s.q = e.target.value; reset(); drawReview(); });
  main.querySelectorAll('select[data-f]').forEach(el => el.addEventListener('change', () => { s[el.dataset.f] = el.value; reset(); drawReview(); }));
  drawReview();
}
/* The three group cards count what the other filters show (search, Assigned to me, status...), with the group's total underneath. */
function drawCards(){
  const s = RV.s, base = rvFiltered(true), box = $('#rvCards'); if(!box) return;
  const stLabel = s.status === 'not_done' ? 'open' : s.status ? STATUS[s.status].toLowerCase() : 'items';
  box.innerHTML = GROUPS.map(([id, name, blurb, types]) => { const g = base.filter(r => r.g === id), all = RV.rows.filter(r => r.g === id).length, un = g.filter(r => !r.assigned_to_id).length;
    return `<button type="button" class="gcard${s.group === id ? ' on' : ''}" data-group="${id}" aria-pressed="${s.group === id}"><span class="gname">${esc(name)}</span><span class="gnum">${g.length.toLocaleString('en-IN')} <small>${esc(stLabel)}</small></span><span class="gtot">of ${all.toLocaleString('en-IN')} items in this group</span><span class="gun${un ? ' warn' : ''}">${g.length ? (un ? `${un.toLocaleString('en-IN')} not assigned` : 'All assigned') : 'Nothing here with these filters'}</span><span class="gblurb">${esc(blurb)}</span></button>`; }).join('');
  box.querySelectorAll('[data-group]').forEach(b => b.addEventListener('click', () => { s.group = s.group === b.dataset.group ? '' : b.dataset.group; s.page = 0; if(RV.picked.size){ RV.picked.clear(); toast('Selection cleared because the filters changed.'); } drawReview(); }));
}
function drawReview(){
  drawCards();
  const s = RV.s, rows = rvFiltered(), total = RV.rows.length;
  const FL = {group: ['Group', v => GROUPS.find(g => g[0] === v)[1]], type: ['Type', v => ITYPE[v]], project: ['Project', v => { const r = RV.rows.find(x => (x.wms_project_id ? String(x.wms_project_id) : 'o' + x.oid) === v); return r ? r.where : v; }],
    role: ['Owner role', v => ROLE[v]], who: ['Assigned to', v => v === 'none' ? 'Not assigned' : memberName(+v)], status: ['Status', v => v === 'not_done' ? 'Open or in progress' : STATUS[v]]};
  const chips = Object.keys(FL).filter(k => s[k]).map(k => [k, `${FL[k][0]}: ${FL[k][1](s[k])}`]);
  if(s.mine) chips.unshift(['mine', 'Assigned to me']); if(s.q.trim()) chips.unshift(['q', `Search: ${s.q.trim()}`]);
  $('#rvSum').innerHTML = `<span class="count" aria-live="polite">Showing ${rows.length.toLocaleString('en-IN')} of ${total.toLocaleString('en-IN')}</span>${chipsHtml(chips)}${chips.length ? '<button type="button" class="linkbtn" data-clear="*">Reset all</button>' : ''}`;
  $('#rvSum').querySelectorAll('[data-clear]').forEach(b => b.addEventListener('click', () => { const k = b.dataset.clear;
    if(k === '*') Object.assign(s, {mine: false, group: '', type: '', project: '', role: '', who: '', status: '', q: ''}); else s[k] = k === 'mine' ? false : ''; s.page = 0; RV.picked.clear(); renderReview($('#main')); }));
  const body = $('#rvBody');
  if(!rows.length){ body.innerHTML = `<div class="tempty"><p>${s.mine ? 'Nothing assigned to you matches these filters.' : 'No review items match these filters.'}</p><button type="button" class="eb" data-clear="*">Clear filters</button></div>`;
    body.querySelector('[data-clear]').addEventListener('click', () => { Object.assign(s, {mine: false, group: '', type: '', project: '', role: '', who: '', status: '', q: ''}); renderReview($('#main')); }); drawBulk(rows); return; }
  s.page = Math.min(s.page, Math.ceil(rows.length / T_PAGE) - 1);
  const pg = rows.slice(s.page * T_PAGE, (s.page + 1) * T_PAGE), allOnPage = pg.every(r => RV.picked.has(r.id));
  const who = r => r.assigned_to_id ? esc(memberName(r.assigned_to_id)) : '<span class="unassigned">Not assigned</span>';
  const tag = r => `<span class="itag g-${r.g}">${esc(r.dpdp ? 'DPDP decision' : ITYPE[r.item_type] || r.item_type)}</span>`;
  body.innerHTML = `<table class="dtable rtable"><thead><tr><th scope="col" class="c-pick"><input type="checkbox" id="rvAll" aria-label="Select the ${pg.length} on this page" ${allOnPage ? 'checked' : ''}></th>${thSort('group', 'Type', s)}${thSort('what', 'What to do', s)}${thSort('where', 'Project', s)}<th scope="col">Owner role</th>${thSort('who', 'Assigned to', s)}${thSort('status', 'Status', s)}</tr></thead>
    <tbody>${pg.map(r => `<tr data-id="${r.id}" class="${RV.open === r.id ? 'sel' : ''}"><td class="c-pick"><input type="checkbox" data-pick="${r.id}" aria-label="Select: ${esc(r.q1.slice(0, 80))}" ${RV.picked.has(r.id) ? 'checked' : ''}></td><td>${tag(r)}</td><td class="c-what"><button type="button" class="rowopen" data-open="${r.id}" title="${esc(r.q1)}">${esc(r.q1)}</button></td><td title="${esc(r.client && r.client !== r.where ? `${r.where} (${r.client})` : r.where)}">${esc(r.where)}${r.client && r.client !== r.where ? `<span class="quiet"> · ${esc(r.client)}</span>` : ''}</td><td>${ROLE[r.assigned_role] || '—'}</td><td>${who(r)}</td><td><span class="badge st-${r.st}">${STATUS[r.st]}</span></td></tr>`).join('')}</tbody></table>
    <ul class="tcards">${pg.map(r => `<li><div class="tc-top"><input type="checkbox" data-pick="${r.id}" aria-label="Select this item" ${RV.picked.has(r.id) ? 'checked' : ''}>${tag(r)}<span class="badge st-${r.st}">${STATUS[r.st]}</span></div><button type="button" class="rowopen" data-open="${r.id}">${esc(r.q1)}</button><div class="tc-meta">${esc(r.where)}${r.client ? ` · ${esc(r.client)}` : ''}</div><div class="tc-meta">${who(r)} · suggested: ${ROLE[r.assigned_role] || 'anyone'}</div></li>`).join('')}</ul>
    ${pagerHtml(s.page, rows.length)}`;
  body.querySelectorAll('[data-sort]').forEach(b => b.addEventListener('click', () => { const k = b.dataset.sort; s.dir = s.sort === k && s.dir === 'asc' ? 'desc' : 'asc'; s.sort = k; s.page = 0; drawReview(); }));
  body.querySelectorAll('[data-page]').forEach(b => b.addEventListener('click', () => { s.page = +b.dataset.page; drawReview(); $('#rvSum').scrollIntoView({block: 'start'}); }));
  body.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => openItem(+b.dataset.open)));
  rowLinks(body, tr => openItem(+tr.dataset.id));
  body.querySelectorAll('[data-pick]').forEach(c => c.addEventListener('change', () => { const id = +c.dataset.pick; c.checked ? RV.picked.add(id) : RV.picked.delete(id); drawReview(); }));
  $('#rvAll').addEventListener('change', e => { pg.forEach(r => e.target.checked ? RV.picked.add(r.id) : RV.picked.delete(r.id)); drawReview(); });
  drawBulk(rows);
}
function drawBulk(rows){
  const bar = $('#rvBulk'), n = RV.picked.size;
  if(!n){ bar.hidden = true; bar.innerHTML = ''; return; }
  const active = RV.team.filter(t => t.is_active);
  bar.hidden = false;
  bar.innerHTML = `<span class="bcount"><b>${n}</b> selected</span>${rows.length > n ? `<button type="button" class="linkbtn" id="bkAll">Select all ${rows.length.toLocaleString('en-IN')} that match</button>` : ''}<button type="button" class="linkbtn" id="bkNone">Clear selection</button>
    <label class="binline"><span>Assign to</span><select id="bkWho"><option value="">Choose a person</option>${active.map(t => opt(t.id, t.name, '')).join('')}</select></label><button type="button" class="eb primary" id="bkAssign">Assign</button>
    <label class="binline"><span>Set status</span><select id="bkSt"><option value="">Choose</option>${Object.entries(STATUS).map(([k, v]) => opt(k, v, '')).join('')}</select></label><button type="button" class="eb" id="bkStatus">Set status</button>`;
  $('#bkNone').addEventListener('click', () => { RV.picked.clear(); drawReview(); });
  $('#bkAll')?.addEventListener('click', () => { rows.forEach(r => RV.picked.add(r.id)); drawReview(); });
  $('#bkAssign').addEventListener('click', () => { const v = $('#bkWho').value; if(!v){ toast('Choose who to assign them to.', true); $('#bkWho').focus(); return; } bulkSave({assigned_to_id: +v}, `assigned to ${memberName(+v)}`); });
  $('#bkStatus').addEventListener('click', () => { const v = $('#bkSt').value; if(!v){ toast('Choose a status.', true); $('#bkSt').focus(); return; } bulkSave({status: v}, `marked ${STATUS[v]}`); });
}
async function bulkSave(patch, verb){
  const ids = [...RV.picked], key = Object.keys(patch)[0];
  const skip = ids.filter(id => { const r = RV.rows.find(x => x.id === id); return key === 'status' ? stOf(r.status) === patch.status && r.status === patch.status : r.assigned_to_id === patch[key]; });
  const todo = ids.filter(id => !skip.includes(id));
  $('#bkAssign').disabled = $('#bkStatus').disabled = true;
  let done = [], failed = 0;
  for(let i = 0; i < todo.length; i += 200){
    const {data, error} = await KN().from('review_item').update(patch).in('id', todo.slice(i, i + 200)).select('id,status,assigned_to_id,note,updated_at,updated_by');
    if(error) failed += Math.min(200, todo.length - i); else data.forEach(d => { const r = RV.rows.find(x => x.id === d.id); Object.assign(r, d, {st: stOf(d.status)}); done.push(d.id); });
  }
  failed += todo.length - done.length - failed;
  RV.picked = new Set(failed ? todo.filter(id => !done.includes(id)) : []);
  toast(`${done.length} ${verb}.${skip.length ? ` ${skip.length} skipped: already ${verb}.` : ''}${failed ? ` ${failed} couldn't be saved and are still selected, so you can try again.` : ''}`, !!failed);
  renderReview($('#main'));
}
/* Turn what cataloging recorded into links people can open: Drive files and folders, Gmail messages, Slack messages. */
const SLACK = 'https://goalkeep.slack.com';
const CHAN = Object.fromEntries(Object.entries(DATA.channels || {}).map(([id, n]) => [n, id]));
function srcLink(id, where){
  const w = where ? am(String(where)) : '';
  if(/^[A-Za-z0-9_-]{25,}$/.test(id)) return srow(`https://drive.google.com/open?id=${encodeURIComponent(id)}`, w || 'Drive file or folder', 'Google Drive', id.length > 30 ? 'doc' : 'folder');
  if(/^[0-9a-f]{16}$/.test(id)) return srow(`https://mail.google.com/mail/u/0/#all/${id}`, w || 'Email', 'Gmail · opens in the mailbox that received it', 'mail');
  if(/^F[A-Z0-9]{8,}$/.test(id)) { const ch = CHAN[w]; return ch ? srow(`${SLACK}/archives/${ch}`, `File shared in ${w}`, `Slack · search the channel for file ${id}`, 'slack') : srow(null, w || 'Slack file', `Slack file ${id}`, 'slack'); }
  return srow(null, w ? `${w} (${id})` : id, '', 'note');
}
function whereLink(w){
  const m = /^(?:slack\s+)?(C[A-Z0-9]{8,})\s+(\d{9,10})\.(\d{6})$/i.exec(w);
  if(m) return srow(`${SLACK}/archives/${m[1]}/p${m[2]}${m[3]}`, 'Slack message', DATA.channels?.[m[1]] ? `Slack · ${DATA.channels[m[1]]}` : 'Slack', 'slack');
  const g = /^gmail\s+([0-9a-f]{16})$/i.exec(w);
  if(g) return srow(`https://mail.google.com/mail/u/0/#all/${g[1]}`, 'Email', 'Gmail · opens in the mailbox that received it', 'mail');
  return srow(null, am(w), '', 'note');
}
const SICON = {doc: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>', folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>', slack: '<path d="M8 4v16M16 4v16M4 8h16M4 16h16"/>', note: '<path d="M5 6h14M5 12h14M5 18h9"/>'};
/* One source as a full-width row: big enough to tap, with what it is and where it opens. */
function srow(href, title, kind, icon){
  const inner = `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${SICON[icon] || SICON.note}</svg><span class="sr-t"><span class="sr-title">${esc(title)}</span>${kind ? `<span class="sr-kind">${esc(kind)}</span>` : ''}</span>${href ? '<span class="sr-go" aria-hidden="true">↗</span>' : ''}`;
  return href ? `<a class="srow" href="${esc(href)}" target="_blank" rel="noopener">${inner}</a>` : `<div class="srow static">${inner}</div>`;
}
function evidenceItems(ev){
  const items = Array.isArray(ev) ? ev : ev && typeof ev === 'object' ? [ev] : [];
  return items.map(e => {
    if(typeof e === 'string') return /^[A-Za-z0-9_-]{25,}$/.test(e) ? srcLink(e) : whereLink(e);
    if(typeof e === 'object' && e){ const id = e.file_id || e.drive_file_id; const by = e.found_by;
      const row = id ? srcLink(String(id), e.title || e.where) : whereLink(String(e.where || e.sources || ''));
      return by ? row.replace('</span></span>', ` · found by ${esc(e.found_by)}</span></span>`) : row; }
    return null; }).filter(Boolean);
}
function evidenceHtml(r){
  // A DPDP decision lists the personal-data items of its project: show each one with its own files.
  if(r.dpdp){
    const kids = (Array.isArray(r.evidence) ? r.evidence : []).map(id => RV.rows.find(x => x.id === Number(id))).filter(Boolean);
    if(!kids.length) return '<p class="quiet">The flagged items for this project were not found.</p>';
    return `<ol class="evkids">${kids.map(k => { const ls = evidenceItems(k.evidence); return `<li><div class="kid-h"><button type="button" class="linkbtn" data-kid="${k.id}">${esc(k.q1)}</button><span class="badge st-${k.st}">${STATUS[k.st]}</span></div>${ls.length ? `<div class="srows">${ls.join('')}</div>` : ''}</li>`; }).join('')}</ol>`;
  }
  const ls = evidenceItems(r.evidence);
  return ls.length ? `<div class="srows">${ls.slice(0, 40).join('')}</div>${ls.length > 40 ? `<p class="quiet">and ${ls.length - 40} more</p>` : ''}` : '<p class="quiet">No file or message was recorded. Start from the project folder.</p>';
}
async function openItem(id){
  const r = RV.rows.find(x => x.id === id); if(!r) return;
  RV.open = id; drawReview();
  const d = $('#rvDrawer'), back = $('#rvBack'), active = RV.team.filter(t => t.is_active || t.id === r.assigned_to_id);
  const folder = r.wms_project_id ? P[String(r.wms_project_id)]?.folder : null;
  const placeLink = r.wms_project_id && P[String(r.wms_project_id)] ? `<a href="#/projects/${r.wms_project_id}">${esc(r.where)}</a>` : r.oid && O[r.oid] ? `<a href="#/opportunities/${r.oid}">${esc(r.where)}</a>` : esc(r.where);
  d.innerHTML = `<div class="dr-head"><div><p class="dr-kicker">${esc(r.dpdp ? 'DPDP decision' : ITYPE[r.item_type])} · ${esc(GROUPS.find(g => g[0] === r.g)[1])}</p><h2 id="rvDH">${esc(r.q1)}</h2><p class="dr-place">${placeLink}${r.client ? ` · ${esc(r.client)}` : ''}</p></div><button type="button" class="eb quiet" id="drX" aria-label="Close">Close</button></div>
    <div class="dr-body">
      ${r.ai_suggestion ? `<section class="nextstep"><h3>Suggested next step</h3><p>${esc(am(r.ai_suggestion))}</p></section>` : ''}
      ${r.answer ? `<section><h3>Earlier answer</h3><p>${esc(am(r.answer))}</p>${r.answered_by ? `<p class="tsub">${esc(r.answered_by)}</p>` : ''}</section>` : ''}
      <section><h3>${r.dpdp ? 'Flagged items in this project' : 'Files and messages to open'}</h3>${evidenceHtml(r)}${folder ? `<div class="srows drfolder">${srow(folder, 'Project folder', 'Google Drive · everything for this project', 'folder')}</div>` : ''}</section>
      <form id="drForm" novalidate>
        <label class="dfield"><span>Assigned to</span><select name="who"><option value="">Not assigned</option>${active.map(t => opt(t.id, t.name + (t.is_active ? '' : ' (has left)'), r.assigned_to_id || '')).join('')}</select><span class="tsub">Suggested owner: ${ROLE[r.assigned_role] || 'anyone'}</span></label>
        <fieldset class="dfield"><legend>Status</legend><div class="seg" role="radiogroup">${Object.entries(STATUS).map(([k, v]) => `<label class="segr"><input type="radio" name="st" value="${k}" ${r.st === k ? 'checked' : ''}><span>${v}</span></label>`).join('')}</div></fieldset>
        <label class="dfield"><span>Note <small class="quiet">(optional)</small></span><textarea name="note" rows="4" placeholder="What you did, or why it won't be fixed">${esc(r.note || '')}</textarea></label>
        <p class="dr-err" id="drErr" role="alert" hidden></p>
        <div class="dr-actions"><button type="submit" class="eb primary" id="drSave">Save changes</button><button type="button" class="eb" id="drCancel">Cancel</button></div>
      </form>
      <section><h3>History</h3><div id="drHist" class="quiet">Loading…</div></section>
    </div>`;
  d.hidden = back.hidden = false; document.body.classList.add('drawer-open');
  const f = $('#drForm'), initial = new FormData(f), dirty = () => { const n = new FormData(f); return ['who', 'st', 'note'].some(k => (n.get(k) || '') !== (initial.get(k) || '')); };
  const close = (force) => { if(!force && dirty() && !confirm('Discard your unsaved changes to this item?')) return;
    d.hidden = back.hidden = true; document.body.classList.remove('drawer-open'); RV.open = null; document.removeEventListener('keydown', onKey); drawReview(); document.querySelector(`.rtable [data-open="${id}"]`)?.focus(); };
  const onKey = e => {
    if(e.key === 'Escape') return close();
    if(e.key !== 'Tab') return;  // keep Tab inside the panel while it is open
    const f = [...d.querySelectorAll('a[href], button:not([disabled]), input, select, textarea')].filter(x => x.offsetParent !== null);
    if(!f.length) return; const first = f[0], last = f[f.length - 1];
    if(e.shiftKey && document.activeElement === first){ e.preventDefault(); last.focus(); } else if(!e.shiftKey && document.activeElement === last){ e.preventDefault(); first.focus(); }
  };
  d.querySelectorAll('[data-kid]').forEach(b => b.addEventListener('click', () => { close(); if(!d.hidden) return; openItem(+b.dataset.kid); }));
  document.addEventListener('keydown', onKey);
  $('#drX').addEventListener('click', () => close()); $('#drCancel').addEventListener('click', () => close()); back.addEventListener('click', () => close(), {once: true});
  f.addEventListener('submit', async e => {
    e.preventDefault(); const n = new FormData(f);
    const patch = {assigned_to_id: n.get('who') ? +n.get('who') : null, status: n.get('st') || r.status, note: (n.get('note') || '').trim() || null};
    if(patch.status === r.st && ['answered', 'applied', 'dismissed'].includes(r.status)) patch.status = r.status;
    if(patch.status === 'wont_fix' && !patch.note){ const er = $('#drErr'); er.textContent = "Say in the note why it won't be fixed."; er.hidden = false; f.note.focus(); return; }
    $('#drSave').disabled = true; $('#drSave').textContent = 'Saving…';
    let q = KN().from('review_item').update(patch).eq('id', r.id); q = r.updated_at ? q.eq('updated_at', r.updated_at) : q.is('updated_at', null);
    const {data, error} = await q.select('id,status,assigned_to_id,note,updated_at,updated_by');
    if(error){ const er = $('#drErr'); er.textContent = `Couldn't save: ${error.message}. Your changes are still here; try again.`; er.hidden = false; $('#drSave').disabled = false; $('#drSave').textContent = 'Save changes'; return; }
    if(!data.length){ const {data: fresh} = await KN().from('review_item').select('id,status,assigned_to_id,note,updated_at,updated_by').eq('id', r.id).single();
      if(fresh) Object.assign(r, fresh, {st: stOf(fresh.status)}); toast('Someone else changed this item while you had it open. Their version is shown now; make your change again.', true); close(true); openItem(r.id); return; }
    const before = {assigned_to_id: r.assigned_to_id ?? null, status: r.status, note: r.note ?? null};
    Object.assign(r, data[0], {st: stOf(data[0].status)}); close(true);
    undoToast('Item saved.', async () => {
      const {data: back, error: ue} = await KN().from('review_item').update(before).eq('id', r.id).eq('updated_at', r.updated_at).select('id,status,assigned_to_id,note,updated_at,updated_by');
      if(ue || !back.length){ toast("Couldn't undo: the item changed since. Open it to check.", true); return; }
      Object.assign(r, back[0], {st: stOf(back[0].status)}); drawReview(); toast('Change undone.');
    });
  });
  markTerm(d.querySelector('.dr-head'), RV.s.q); markTerm(d.querySelector('.dr-body section'), RV.s.q);
  f.querySelector('select').focus();
  const {data: hist} = await KN().from('edit_log').select('field,old_value,new_value,edited_by,edited_at').eq('table_name', 'review_item').eq('record_id', String(r.id)).order('edited_at', {ascending: false}).limit(20);
  const val = (fld, v) => v == null ? 'none' : fld === 'assigned_to_id' ? memberName(+v) || 'someone' : fld === 'status' ? STATUS[stOf(v)] || v : String(v).slice(0, 80);
  const FN = {assigned_to_id: 'Assigned to', status: 'Status', note: 'Note'};
  if($('#drHist')) $('#drHist').innerHTML = hist && hist.length ? `<ul class="hlist">${hist.map(h => `<li><b>${FN[h.field] || h.field}</b>: ${esc(val(h.field, h.old_value))} → ${esc(val(h.field, h.new_value))}<span class="tsub">${esc(/@/.test(h.edited_by) ? h.edited_by : 'Set up by the KMS')}, ${fmtDay(h.edited_at)}</span></li>`).join('')}</ul>` : 'No changes yet.';
}

/* A toast with an Undo button, for changes that are easy to reverse. */
function undoToast(msg, undo){
  let t = document.getElementById('undoToast');
  if(!t){ t = document.createElement('div'); t.id = 'undoToast'; t.className = 'undotoast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.innerHTML = `<span>${esc(msg)}</span><button type="button">Undo</button>`; t.hidden = false;
  clearTimeout(t._h); t._h = setTimeout(() => { t.hidden = true; }, 8000);
  t.querySelector('button').addEventListener('click', () => { t.hidden = true; undo(); }, {once: true});
}
