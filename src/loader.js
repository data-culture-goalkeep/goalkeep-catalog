import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm';

const sb = createClient(window.GK.url, window.GK.key, { auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true } });
const main = document.getElementById('main'), who = document.getElementById('who');
const card = html => { main.innerHTML = `<div class="gate"><div class="gate-card">${html}</div></div>`; };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const GOALKEEP = /@goalkeep\.(net|org)$/i;

function signInCard(note){
  card(`<h1>Goalkeep catalog</h1><p>Past projects and opportunities, for Goalkeep staff to look up, review and edit.</p>
    ${note ? `<p class="gate-note">${note}</p>` : ''}
    <button type="button" class="eb primary big" id="go">Sign in with Google</button>
    <p class="gate-small">Use your goalkeep.net or goalkeep.org account.</p>`);
  document.getElementById('go').addEventListener('click', () => sb.auth.signInWithOAuth({
    provider: 'google', options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: 'select_account' } } }));
}
async function signOut(){ await sb.auth.signOut(); location.hash = ''; location.reload(); }

async function all(q, size = 1000){ // page past the API's row limit
  let out = [], from = 0;
  for(;;){ const { data, error } = await q().range(from, from + size - 1); if(error) throw error; out = out.concat(data); if(data.length < size) return out; from += size; }
}

async function start(session){
  const email = session.user.email || '';
  who.innerHTML = `<span>${esc(email)}</span><button type="button" class="eb quiet small" id="out">Sign out</button>`;
  document.getElementById('out').addEventListener('click', signOut);
  if(!GOALKEEP.test(email)){ card(`<h1>This account can't open the catalog</h1><p>You're signed in as ${esc(email)}. The catalog is open to goalkeep.net and goalkeep.org Google accounts only.</p><button type="button" class="eb primary" id="sw">Sign in with another account</button>`);
    document.getElementById('sw').addEventListener('click', signOut); return; }
  card(`<p class="gate-load">Loading the catalog</p>`);
  const kn = () => sb.schema('knowledge');
  try {
    const [snap, projects, opps, terms] = await Promise.all([
      all(() => kn().from('catalog_snapshot').select('seq,chunk,built_at').order('seq')),
      all(() => kn().from('project_catalog').select(window.GK.psel).order('wms_project_id')),
      all(() => kn().from('opportunity').select(window.GK.osel).eq('catalog_status', 'catalogued').order('wms_opportunity_id')),
      all(() => kn().from('taxonomy_term').select('facet,code,label').eq('is_active', true))]);
    if(!snap.length) throw new Error('The catalog has no data for this account yet.');
    const DATA = JSON.parse(snap.map(s => s.chunk).join(''));
    window.bootCatalog(DATA, { sb, email, projects, opps, terms });
  } catch(e){
    card(`<h1>The catalog didn't load</h1><p>${esc(e.message || e)}</p><p class="gate-small">If this keeps happening, tell the catalog admin and mention this message.</p><button type="button" class="eb" id="retry">Try again</button>`);
    document.getElementById('retry').addEventListener('click', () => location.reload());
  }
}

const { data: { session } } = await sb.auth.getSession();
if(session){ window.__booted = true; start(session); } else signInCard(esc(new URLSearchParams(location.search).get('error_description') || ''));
sb.auth.onAuthStateChange((ev, s) => { if(ev === 'SIGNED_IN' && s && !window.__booted){ window.__booted = true; start(s); } });
