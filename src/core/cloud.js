// Nube con Supabase: entrar con Google y guardar perfil, trofeos y partida.
// Si src/config.js no tiene URL y clave, todo esto queda apagado y el juego guarda sólo en el navegador.
// La librería (src/vendor/supabase.js) se carga sólo cuando hace falta.
import { SUPABASE_URL, SUPABASE_ANON_KEY, CLOUD_HOSTS } from '../config.js';

let client = null;
let loading = null;

export const cloudAvailable = () => !!(SUPABASE_URL && SUPABASE_ANON_KEY)
  && typeof location !== 'undefined' && CLOUD_HOSTS.includes(location.hostname);

function loadLib() {
  if (globalThis.supabase?.createClient) return Promise.resolve(globalThis.supabase);
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = new URL('../vendor/supabase.js', import.meta.url).href;
    s.onload = () => resolve(globalThis.supabase);
    s.onerror = () => reject(new Error('No se pudo cargar la librería de la nube.'));
    document.head.appendChild(s);
  });
  return loading;
}

// Crea el cliente y termina el regreso de Google si venimos de ahí. Devuelve el usuario o null.
export async function cloudInit() {
  if (!cloudAvailable()) return null;
  if (!client) {
    const lib = await loadLib();
    client = lib.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { flowType: 'pkce', persistSession: true, detectSessionInUrl: true, autoRefreshToken: true },
    });
  }
  const { data } = await client.auth.getSession();
  // Limpia el ?code= de la barra de direcciones después de volver de Google.
  if (location.search.includes('code=')) history.replaceState(null, '', location.pathname + location.hash);
  return data.session?.user || null;
}

export async function signInWithGoogle() {
  if (!client) await cloudInit();
  const { error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: 'select_account' } },
  });
  if (error) throw error;
}

export async function cloudSignOut() { if (client) await client.auth.signOut(); }

// Perfil: nombre (de la lista), trofeos y estadísticas.
export async function getProfile(uid) {
  const { data, error } = await client.from('profiles').select('id,name,trophies,stats').eq('id', uid).maybeSingle();
  if (error) throw error;
  return data;
}
export async function putProfile(p) {
  const { error } = await client.from('profiles').upsert({ id: p.id, name: p.name, trophies: p.trophies || {}, stats: p.stats || {} });
  if (error) throw error;
}

// Partida: una por jugador (slot 'main').
export async function pullSave(uid) {
  const { data, error } = await client.from('saves').select('data,updated_at').eq('user_id', uid).eq('slot', 'main').maybeSingle();
  if (error) throw error;
  return data ? { json: JSON.stringify(data.data), at: Date.parse(data.updated_at) } : null;
}
export async function pushSave(uid, json) {
  const { error } = await client.from('saves').upsert({ user_id: uid, slot: 'main', data: JSON.parse(json), updated_at: new Date().toISOString() });
  if (error) throw error;
}
export async function deleteSave(uid) {
  await client.from('saves').delete().eq('user_id', uid).eq('slot', 'main');
}
