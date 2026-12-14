// Base de datos de cuentas y progreso: Turso (SQLite en la nube) en producción y un archivo
// local.db en desarrollo si no hay TURSO_DATABASE_URL. Las tablas se crean solas la primera vez.
import { createClient, type Client } from '@libsql/client';
import { GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET, TURSO_AUTH_TOKEN, TURSO_DATABASE_URL } from 'astro:env/server';

const SCHEMA = [
  // id = id numérico de GitHub (no cambia aunque el usuario cambie de nombre)
  `CREATE TABLE IF NOT EXISTS users (
     id INTEGER PRIMARY KEY,
     login TEXT NOT NULL,
     name TEXT,
     avatar TEXT,
     created_at TEXT NOT NULL,
     seen_at TEXT NOT NULL
   )`,
  // id = SHA-256 del token de la cookie: si se filtra la tabla, no sirve para entrar
  `CREATE TABLE IF NOT EXISTS sessions (
     id TEXT PRIMARY KEY,
     user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     expires_at INTEGER NOT NULL
   )`,
  `CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id)`,
  `CREATE TABLE IF NOT EXISTS progress (
     user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
     data TEXT NOT NULL,
     updated_at TEXT NOT NULL
   )`,
  // credencial: personalización y si tiene enlace público (/tarjeta/<login>/)
  `CREATE TABLE IF NOT EXISTS cards (
     user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
     public INTEGER NOT NULL DEFAULT 0,
     settings TEXT NOT NULL,
     updated_at TEXT NOT NULL
   )`,
  `CREATE INDEX IF NOT EXISTS users_login ON users(login COLLATE NOCASE)`,
];

/** ¿hay todo lo necesario para iniciar sesión y guardar? */
export const enabled = () => !!(GITHUB_CLIENT_ID && GITHUB_CLIENT_SECRET && (TURSO_DATABASE_URL || import.meta.env.DEV));

let client: Client | undefined;
let ready: Promise<unknown> | undefined;

export async function db(): Promise<Client> {
  client ??= createClient({ url: TURSO_DATABASE_URL || 'file:local.db', authToken: TURSO_AUTH_TOKEN || undefined });
  ready ??= client.batch(SCHEMA, 'write').catch((e) => {
    ready = undefined; // reintenta en la siguiente petición
    throw e;
  });
  await ready;
  return client;
}
