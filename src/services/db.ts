import { PGlite } from '@electric-sql/pglite'

let dbInstance: PGlite | null = null

export const DEFAULT_SEED_SQL = `
  CREATE TABLE utenti (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(50) NOT NULL,
    ruolo VARCHAR(20) NOT NULL
  );
  INSERT INTO utenti (nome, ruolo) VALUES
    ('Damiano', 'Admin'),
    ('Mario', 'User'),
    ('Luigi', 'User');
`

const getDb = async (): Promise<PGlite> => {
  if (!dbInstance) {
    dbInstance = new PGlite()
    await dbInstance.waitReady
  }
  return dbInstance
}

// Inizializza PGlite in RAM e carica lo schema iniziale
export const initDb = async (seedSql: string = DEFAULT_SEED_SQL) => {
  const db = await getDb()
  await db.exec(`
    DROP SCHEMA IF EXISTS public CASCADE;
    CREATE SCHEMA public;
    ${seedSql}
  `)
}

// Esegue una singola query SQL e restituisce le righe risultanti
export const executeSql = async (sql: string) => {
  const db = await getDb()
  return await db.query(sql)
}

// Ripristina lo schema public da zero e ricarica il dataset del concetto attivo
export const resetDatabase = async (seedSql: string = DEFAULT_SEED_SQL) => {
  const db = await getDb()
  await db.exec(`
    DROP SCHEMA IF EXISTS public CASCADE;
    CREATE SCHEMA public;
    ${seedSql}
  `)
}

// Legge tutte le righe della tabella sorgente includendo l'indirizzo fisico ctid
export const fetchSourceWithCtid = async (tableName: string) => {
  const res = await executeSql(`SELECT ctid::text AS _ctid, * FROM ${tableName};`)
  return res.rows
}

// Restituisce il Set esatto dei _ctid che superano la clausola WHERE
export const fetchMatchingCtids = async (
  tableName: string,
  whereSql: string | null
): Promise<Set<string>> => {
  const query = whereSql
    ? `SELECT ctid::text AS _ctid FROM ${tableName} WHERE ${whereSql};`
    : `SELECT ctid::text AS _ctid FROM ${tableName};`

  const res = await executeSql(query)
  return new Set(res.rows.map((r: any) => r._ctid))
}