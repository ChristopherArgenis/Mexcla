// Sesión del jugador: quién está jugando y dónde vive su partida.
// Hoy todo se guarda en este navegador (backend local). Para la nube basta con otro backend con los
// mismos métodos (por ejemplo Supabase: auth + una tabla de partidas); el resto del juego no cambia.

// Nombres permitidos: el jugador elige de esta lista, así no hay nombres raros ni ofensivos.
export const PLAYER_NAMES = [
  'Chef Lupe', 'Chef Toño', 'Chef Mari', 'Chef Beto', 'Chef Chuy', 'Chef Rosy', 'Chef Paco', 'Chef Lety',
  'Chef Nacho', 'Chef Tere', 'Chef Memo', 'Chef Gaby', 'Chef Lalo', 'Chef Chela', 'Chef Quique', 'Chef Male',
  'Doña Cuca', 'Don Pancho', 'Doña Yola', 'Don Neto', 'Seño Cata', 'Profe Raúl', 'Güera', 'Flaco',
];
export const MAX_PROFILES = 4;

const PROFILES_KEY = 'mexcla.profiles.v1';
const SESSION_KEY = 'mexcla.session.v1';
const LEGACY_SAVE_KEY = 'mexcla.save.v1';
const saveKey = (profileId) => `mexcla.save.v1:${profileId}`;

// Backend local (localStorage). Un backend en la nube implementa lo mismo: listProfiles, writeProfiles,
// readSave, writeSave, removeSave, y si quiere, signIn/signOut con su propio proveedor de identidad.
export function localBackend(storage = globalThis.localStorage) {
  const get = (k) => { try { return storage.getItem(k); } catch { return null; } };
  const set = (k, v) => { try { storage.setItem(k, v); return true; } catch { return false; } };
  const del = (k) => { try { storage.removeItem(k); } catch { /* sin almacenamiento */ } };
  return {
    kind: 'local',
    listProfiles() { try { return JSON.parse(get(PROFILES_KEY)) || []; } catch { return []; } },
    writeProfiles(list) { set(PROFILES_KEY, JSON.stringify(list)); },
    currentId() { return get(SESSION_KEY); },
    setCurrent(id) { if (id) set(SESSION_KEY, id); else del(SESSION_KEY); },
    readSave(id) { return get(saveKey(id)); },
    writeSave(id, json) { return set(saveKey(id), json); },
    removeSave(id) { del(saveKey(id)); },
    readLegacy() { return get(LEGACY_SAVE_KEY); },
    removeLegacy() { del(LEGACY_SAVE_KEY); },
  };
}

export function createSession(backend = localBackend()) {
  const uid = () => `p${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
  const session = {
    backend,
    profiles() { return backend.listProfiles(); },
    user() { const id = backend.currentId(); return session.profiles().find((p) => p.id === id) || null; },
    // Nombres que todavía no usa otro perfil de este navegador.
    freeNames(except = null) {
      const used = new Set(session.profiles().filter((p) => p.id !== except).map((p) => p.name));
      return PLAYER_NAMES.filter((n) => !used.has(n));
    },
    create(name) {
      if (!PLAYER_NAMES.includes(name)) throw new Error('Elige un nombre de la lista.');
      const list = session.profiles();
      if (list.filter((p) => p.provider !== 'cloud').length >= MAX_PROFILES) throw new Error(`Máximo ${MAX_PROFILES} jugadores sin cuenta en este navegador.`);
      if (list.some((p) => p.name === name)) throw new Error('Ese nombre ya lo usa otro jugador aquí.');
      const p = { id: uid(), name, provider: 'local', createdAt: Date.now(), trophies: {}, stats: {} };
      // La primera cuenta hereda la partida que había antes de que existieran las sesiones.
      if (!list.length) {
        const legacy = backend.readLegacy();
        if (legacy) { backend.writeSave(p.id, legacy); backend.removeLegacy(); }
      }
      backend.writeProfiles([...list, p]);
      backend.setCurrent(p.id);
      return p;
    },
    signIn(id) {
      if (!session.profiles().some((p) => p.id === id)) throw new Error('Ese jugador no existe.');
      backend.setCurrent(id);
      return session.user();
    },
    signOut() { backend.setCurrent(null); },
    rename(id, name) {
      if (!PLAYER_NAMES.includes(name)) throw new Error('Elige un nombre de la lista.');
      const list = session.profiles();
      if (list.some((p) => p.name === name && p.id !== id)) throw new Error('Ese nombre ya lo usa otro jugador aquí.');
      backend.writeProfiles(list.map((p) => (p.id === id ? { ...p, name } : p)));
    },
    // Jugador con cuenta (correo y contraseña): su perfil local lleva el id de la nube y se sincroniza.
    linkCloud(cloudId, name, extra = {}) {
      if (!PLAYER_NAMES.includes(name)) throw new Error('Elige un nombre de la lista.');
      const id = `g_${cloudId}`;
      const list = session.profiles();
      const prev = list.find((p) => p.id === id);
      const p = { trophies: {}, stats: {}, createdAt: Date.now(), ...prev, ...extra, id, name, provider: 'cloud', cloudId };
      backend.writeProfiles(prev ? list.map((x) => (x.id === id ? p : x)) : [...list, p]);
      backend.setCurrent(id);
      return p;
    },
    updateProfile(id, patch) {
      const list = session.profiles();
      backend.writeProfiles(list.map((p) => (p.id === id ? { ...p, ...patch } : p)));
      return session.profiles().find((p) => p.id === id);
    },
    // Trofeo nuevo para el jugador con sesión: devuelve true sólo la primera vez.
    award(trophyId, info = {}) {
      const u = session.user();
      if (!u || (u.trophies || {})[trophyId]) return false;
      session.updateProfile(u.id, { trophies: { ...(u.trophies || {}), [trophyId]: { at: Date.now(), ...info } } });
      return true;
    },
    // Estadísticas de carrera del jugador (sobreviven a partidas nuevas).
    bumpStats(fn) {
      const u = session.user();
      if (!u) return null;
      return session.updateProfile(u.id, { stats: fn({ ...(u.stats || {}) }) }).stats;
    },
    remove(id) {
      backend.removeSave(id);
      backend.writeProfiles(session.profiles().filter((p) => p.id !== id));
      if (backend.currentId() === id) backend.setCurrent(null);
    },
    // Partida del jugador con sesión.
    readSave() { const u = session.user(); return u ? backend.readSave(u.id) : null; },
    writeSave(json) {
      const u = session.user();
      if (!u) return false;
      session.updateProfile(u.id, { savedAt: Date.now() });
      return backend.writeSave(u.id, json);
    },
    clearSave() { const u = session.user(); if (u) backend.removeSave(u.id); },
    saveInfoOf(id) { try { return JSON.parse(backend.readSave(id)); } catch { return null; } },
  };
  return session;
}
