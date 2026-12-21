// Proyecto de Supabase del juego. La clave publicable es pública por diseño:
// la seguridad la dan las reglas RLS de supabase/migrations/0001_mexcla_cloud.sql.
export const SUPABASE_URL = 'https://dmdmcinmhqpbuodbuojd.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_A6Ykui_gcpILN-vqzcG1sA_WAvNHEey';
// Dónde se puede entrar con Google (deben estar también en Supabase → Auth → URL Configuration).
// En cualquier otro lugar (por ejemplo un artefacto de claude.ai) se juega sin cuenta.
export const CLOUD_HOSTS = ['christopherargenis.github.io', 'localhost', '127.0.0.1'];
