// Connexió amb la base de dades (Supabase → Project Settings → API).
// Aquests dos valors són públics: la base de dades es protegeix amb els permisos de supabase/schema.sql.
// No hi posis mai la clau «service_role» o «secret».
//
// Si es deixen buits, l'eina funciona en mode de prova i guarda les dades només en aquest navegador.
export const SUPABASE_URL = 'https://flqjjtcsrxurptzcqwgw.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_VVlW9ZaLfNV3xj50zMnYpw_vbH1qYf8';
