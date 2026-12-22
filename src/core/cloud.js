// Nube con Supabase: cuenta con correo y contraseña; guarda perfil, trofeos y partida.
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

// Crea el cliente y recupera la sesión guardada. Devuelve el usuario o null.
export async function cloudInit() {
  if (!cloudAvailable()) return null;
  if (!client) {
    const lib = await loadLib();
    client = lib.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: true, detectSessionInUrl: false, autoRefreshToken: true },
    });
  }
  const { data } = await client.auth.getSession();
  return data.session?.user || null;
}

// Errores de Supabase en palabras de la fonda.
function friendly(error) {
  const m = (error?.message || '').toLowerCase();
  if (m.includes('invalid login')) return 'Correo o contraseña incorrectos.';
  if (m.includes('already registered') || m.includes('already been registered')) return 'Ese correo ya tiene cuenta: usa "Ya tengo cuenta".';
  if (m.includes('password')) return 'La contraseña debe tener al menos 6 caracteres.';
  if (m.includes('email') && (m.includes('invalid') || m.includes('valid'))) return 'Ese correo no parece válido.';
  if (m.includes('rate') || m.includes('too many')) return 'Demasiados intentos. Espera un minuto y vuelve a intentar.';
  if (m.includes('not confirmed')) return 'Falta confirmar el correo de esa cuenta.';
  if (m.includes('fetch') || m.includes('network')) return 'Sin conexión con la nube. Revisa tu internet.';
  return error?.message || 'No se pudo conectar con la nube.';
}

// Crear cuenta o entrar con correo y contraseña. Devuelve el usuario.
export async function signUpEmail(email, password) {
  if (!client) await cloudInit();
  const { data, error } = await client.auth.signUp({ email, password });
  if (error) throw new Error(friendly(error));
  if (data.session) return data.user;
  // Sin sesión: o el proyecto pide confirmar el correo, o el correo ya existía.
  try { return await signInEmail(email, password); } catch {
    throw new Error('Revisa tu correo para confirmar la cuenta y luego entra con "Ya tengo cuenta".');
  }
}
export async function signInEmail(email, password) {
  if (!client) await cloudInit();
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error(friendly(error));
  return data.user;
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
