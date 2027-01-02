import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm';

const sb = createClient(window.GK.url, window.GK.key, { auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true } });
const main = document.getElementById('main'), who = document.getElementById('who');
const card = html => { main.innerHTML = `<div class="gate"><div class="gate-card">${html}</div></div>`; };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const GOALKEEP = /@goalkeep\.(net|org)$/i;

function signInCard(note){
  card(`<span class="gate-mark" role="img" aria-label="Goalkeep"></span><h1>Goalkeep Knowledge Management System</h1><p>Six years of Goalkeep's projects, proposals and deliverables in one place: find similar past work, reuse what we built, and keep the records accurate.</p>
    ${note ? `<p class="gate-note">${note}</p>` : ''}
    <button type="button" class="eb primary big" id="go">Sign in with Google</button>
    <p class="gate-small">Use your goalkeep.net or goalkeep.org account.</p>`);
  document.getElementById('go').addEventListener('click', () => sb.auth.signInWithOAuth({
    provider: 'google', options: { redirectTo: location.origin, queryParams: { prompt: 'select_account' } } }));
}
async function signOut(){
  // Revoke the session on the server if we can, then always clear it in this browser, so an expired
  // or already-revoked token can't leave the person signed in after the reload.
  try { const { error } = await sb.auth.signOut(); if(error) await sb.auth.signOut({ scope: 'local' }); } catch(e) { try { await sb.auth.signOut({ scope: 'local' }); } catch(_) {} }
  try { Object.keys(localStorage).filter(k => k.startsWith('sb-')).forEach(k => localStorage.removeItem(k)); } catch(e) {}
  location.replace(location.origin + location.pathname);
}

async function all(q, size = 1000){ // page past the API's row limit
  let out = [], from = 0;
  for(;;){ const { data, error } = await q().range(from, from + size - 1); if(error) throw error; out = out.concat(data); if(data.length < size) return out; from += size; }
}

const AM = [['organisations','organizations'],['Organisation','Organization'],['organisation','organization'],['Programmes','Programs'],['programmes','programs'],['Programme','Program'],['programme','program'],['enrolment','enrollment'],['Enrolment','Enrollment'],['behaviour','behavior'],['centre','center']];
const am = x => typeof x !== 'string' ? x : AM.reduce((s, [a, b]) => s.split(a).join(b), x).replace(/([a-z])isation/g, '$1ization');
const MT_ORDER = ['originated', 'showcase', 'pm_added', 'ai_suggested'];
function assemble(S, projects, opps, ents, matches, checks = [], oents = []){
  const PR = Object.fromEntries(projects.map(r => [String(r.wms_project_id), r]));
  const OR = Object.fromEntries(opps.map(r => [String(r.wms_opportunity_id), r]));
  const MB = {}; matches.forEach(m => (MB[String(m.wms_opportunity_id)] ||= []).push(m));
  const names = Object.fromEntries(projects.map(r => [String(r.wms_project_id), [r.project_name, r.client_name]]));
  return {built: S.built, links: S.links, labels: S.labels, channels: S.channels, pmap: S.pmap, gkown: S.gkown || [], dtypes: S.dtypes || [], ids_fields: S.ids_fields || {},
    pstart: Object.fromEntries(projects.map(r => [String(r.wms_project_id), r.start_date])), pend: Object.fromEntries(projects.map(r => [String(r.wms_project_id), r.end_date])),
    projects: S.projects.filter(s => PR[s.id]).map(s => { const r = PR[s.id];
      return {id: s.id, client: r.client_name, name: r.project_name, start: r.start_date, end: r.end_date, folder: r.drive_project_folder_url, notes: am(r.notes),
        ptype: s.ptype, pm: s.pm, similar: s.similar, status: r.review_status, tags: {geography: s.geo || []}, deliverables: [], ...(r.enr_src || r.enr_cov ? {enr: {n: (r.enr_src || []).reduce((a, x) => (a[x.type] = (a[x.type] || 0) + 1, a), {}), cov: am(r.enr_cov || '')}} : {})}; }),
    opps: opps.map(r => { const s = {id: String(r.wms_opportunity_id)}; s.fc = S.fcfix[s.id] ?? r.first_contact_date; s.amt = r.amount;
      const m = (MB[s.id] || []).sort((a, b) => MT_ORDER.indexOf(a.match_type) - MT_ORDER.indexOf(b.match_type) || (b.similarity || 0) - (a.similarity || 0))
        .map(x => { const p = String(x.wms_project_id), nc = names[p] || S.pmap[p] || []; return {t: x.match_type, p, n: nc[0], c: nc[1], w: x.why}; });
      return {id: s.id, name: am(r.opportunity_name), org: r.org_name, offer: r.offering_pitched, status: r.status, stage: r.stage, amt: s.amt, fc: s.fc, ps: r.proposal_sent_date,
        pst: r.proposal_status, pnote: am(r.proposal_note), partners: r.partners || [], callnotes: r.call_notes || [], slack: r.slack_threads || [], notes: am(r.notes), m,
        need: '', approach: '', history: '', outputs: [], sl: [], dom: [], bg: [], geo: [], proposals: []}; }),
    ents: ents.filter(e => e.in_ids !== false).map(e => ({id: e.id, pid: String(e.wms_project_id), t: e.entity_type, o: e.original_entity_type, r: e.entity_role,
      n: am(e.client_entity_name + (e.entity_type === 'other' && e.proposed_entity_type ? ` [${e.proposed_entity_type.replace(/_/g, ' ')}]` : '')),
      d: am(e.description), g: am(e.grain), s: e.system_status, k: e.key_fields || []})),
    // How the IDS model was tested against opportunities that didn't become projects (one row per check, one per record).
    ochecks: checks.map(c => ({key: c.check_key, ids: (c.wms_opportunity_ids || []).map(String), kind: am(c.project_kind), fit: c.fit, why: am(c.why), gaps: (c.relationship_gaps || []).map(am), on: c.checked_on})),
    oents: oents.map(e => ({key: e.check_key, n: am(e.client_entity_name), d: am(e.description), g: am(e.grain), f0: e.fit_at_check, gap: am(e.gap_note), p: e.proposed_type, t: e.ids_type, f: e.ids_fit}))};
}

async function start(session){
  const email = session.user.email || '';
  who.innerHTML = `<span>${esc(email)}</span><button type="button" class="eb quiet small" id="out">Sign out</button>`;
  document.getElementById('out').addEventListener('click', signOut);
  if(!GOALKEEP.test(email)){ card(`<h1>This account can't open the KMS</h1><p>You're signed in as ${esc(email)}. The KMS is open to goalkeep.net and goalkeep.org Google accounts only.</p><button type="button" class="eb primary" id="sw">Sign in with another account</button>`);
    document.getElementById('sw').addEventListener('click', signOut); return; }
  document.getElementById('bar').hidden = false; // the top bar is only for people who can use it
  card(`<p class="gate-load">Loading the KMS</p>`);
  const kn = () => sb.schema('knowledge');
  try {
    const [snap, projects, opps, terms, ents, matches, checks, oents] = await Promise.all([
      all(() => kn().from('catalog_snapshot').select('seq,chunk,built_at').order('seq')),
      all(() => kn().from('project_catalog').select(window.GK.psel + ',client_name,project_name,start_date,end_date,drive_project_folder_url,notes,enr_cov:enrichment_sources->>coverage_note,enr_src:enrichment_sources->sources').order('wms_project_id')),
      all(() => kn().from('opportunity').select(window.GK.osel + ',opportunity_name,org_name,offering_pitched,status,stage,amount,first_contact_date,proposal_sent_date,proposal_status,proposal_note,partners,call_notes,slack_threads,notes').eq('catalog_status', 'catalogued').order('wms_opportunity_id')),
      all(() => kn().from('taxonomy_term').select('facet,code,label').eq('is_active', true)),
      all(() => kn().from('project_entity').select('id,wms_project_id,entity_type,original_entity_type,proposed_entity_type,entity_role,client_entity_name,description,grain,system_status,key_fields,in_ids').order('id')),
      all(() => kn().from('opportunity_match').select('wms_opportunity_id,wms_project_id,match_type,similarity,why').order('id')),
      all(() => kn().from('opportunity_model_check').select('check_key,wms_opportunity_ids,project_kind,fit,why,relationship_gaps,checked_on').order('check_key')),
      all(() => kn().from('opportunity_entity').select('id,check_key,client_entity_name,description,grain,fit_at_check,gap_note,proposed_type,ids_type,ids_fit').order('id'))]);
    if(!snap.length) throw new Error('The KMS has no data for this account yet.');
    const DATA = assemble(JSON.parse(snap.map(s => s.chunk).join('')), projects, opps, ents, matches, checks, oents);
    window.bootCatalog(DATA, { sb, email, projects, opps, terms });
  } catch(e){
    card(`<h1>The KMS didn't load</h1><p>${esc(e.message || e)}</p><p class="gate-small">If this keeps happening, tell the KMS admin and mention this message.</p><button type="button" class="eb" id="retry">Try again</button>`);
    document.getElementById('retry').addEventListener('click', () => location.reload());
  }
}

const { data: { session } } = await sb.auth.getSession();
if(session){ window.__booted = true; start(session); } else signInCard(esc(new URLSearchParams(location.search).get('error_description') || ''));
sb.auth.onAuthStateChange((ev, s) => { if(ev === 'SIGNED_IN' && s && !window.__booted){ window.__booted = true; start(s); } });
