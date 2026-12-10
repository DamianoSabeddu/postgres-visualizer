import { PGlite } from '@electric-sql/pglite'

export type ConstraintType = 'PRIMARY KEY' | 'UNIQUE' | 'CHECK' | 'FOREIGN KEY'

export interface TableConstraintSchema {
  name: string
  type: ConstraintType
  definition: string
  columns: string[]
}

export interface TableColumnSchema {
  position: number
  name: string
  dataType: string
  notNull: boolean
  defaultValue: string | null
  isPrimaryKey: boolean
  isUnique: boolean
  isForeignKey: boolean
  checkExpressions: string[]
}

export interface TableSchema {
  tableName: string
  columns: TableColumnSchema[]
  constraints: TableConstraintSchema[]
  primaryKeyColumns: string[]
}

let dbInstance: PGlite | null = null

const getDb = (): PGlite => {
  if (!dbInstance) {
    dbInstance = new PGlite()
  }
  return dbInstance
}

const mapConstraintType = (code: string): ConstraintType | null => {
  switch (code) {
    case 'p':
      return 'PRIMARY KEY'
    case 'u':
      return 'UNIQUE'
    case 'c':
      return 'CHECK'
    case 'f':
      return 'FOREIGN KEY'
    default:
      return null
  }
}

export const initDb = async (seedSql: string): Promise<void> => {
  const db = getDb()
  await db.waitReady
  await resetDatabase(seedSql)
}

export const resetDatabase = async (seedSql: string): Promise<void> => {
  const db = getDb()
  await db.exec(`
    DROP SCHEMA IF EXISTS public CASCADE;
    CREATE SCHEMA public;
  `)
  if (seedSql.trim()) {
    await db.exec(seedSql)
  }
}

export const executeSql = async (sql: string) => {
  const db = getDb()
  return await db.query(sql)
}

export const executeMultiSql = async (sql: string) => {
  const db = getDb()
  return await db.exec(sql)
}

export const fetchPublicTables = async (): Promise<string[]> => {
  const db = getDb()
  const res = await db.query<{ table_name: string }>(`
    SELECT c.relname AS table_name
    FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind = 'r'
    ORDER BY c.relname;
  `)
  return res.rows.map((r) => r.table_name)
}

export const fetchTableSchema = async (tableName: string): Promise<TableSchema | null> => {
  const db = getDb()
  const safeName = tableName.replace(/"/g, '')

  const colRes = await db.query<{
    position: number
    name: string
    data_type: string
    not_null: boolean
    default_value: string | null
  }>(
    `
    SELECT
      a.attnum AS position,
      a.attname AS name,
      pg_catalog.format_type(a.atttypid, a.atttypmod) AS data_type,
      a.attnotnull AS not_null,
      pg_catalog.pg_get_expr(d.adbin, d.adrelid) AS default_value
    FROM pg_catalog.pg_attribute a
    JOIN pg_catalog.pg_class c ON c.oid = a.attrelid
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    LEFT JOIN pg_catalog.pg_attrdef d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
    WHERE n.nspname = 'public'
      AND c.relname = $1
      AND a.attnum > 0
      AND NOT a.attisdropped
    ORDER BY a.attnum;
    `,
    [safeName]
  )

  if (colRes.rows.length === 0) return null

  const conRes = await db.query<{
    name: string
    type: string
    definition: string
    columns: string[]
  }>(
    `
    SELECT
      con.conname AS name,
      con.contype::text AS type,
      pg_catalog.pg_get_constraintdef(con.oid) AS definition,
      ARRAY(
        SELECT att.attname
        FROM unnest(con.conkey) WITH ORDINALITY AS k(attnum, ord)
        JOIN pg_catalog.pg_attribute att
          ON att.attrelid = con.conrelid AND att.attnum = k.attnum
        ORDER BY k.ord
      ) AS columns
    FROM pg_catalog.pg_constraint con
    JOIN pg_catalog.pg_class c ON c.oid = con.conrelid
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = $1
    ORDER BY con.contype, con.conname;
    `,
    [safeName]
  )

  const constraints: TableConstraintSchema[] = []
  for (const row of conRes.rows) {
    const mappedType = mapConstraintType(row.type)
    if (!mappedType) continue
    constraints.push({
      name: row.name,
      type: mappedType,
      definition: row.definition,
      columns: Array.isArray(row.columns) ? row.columns : [],
    })
  }

  const pkSet = new Set<string>()
  const uniqueSet = new Set<string>()
  const fkSet = new Set<string>()
  const checksByCol = new Map<string, string[]>()

  for (const con of constraints) {
    if (con.type === 'PRIMARY KEY') {
      con.columns.forEach((c) => pkSet.add(c))
    } else if (con.type === 'UNIQUE') {
      con.columns.forEach((c) => uniqueSet.add(c))
    } else if (con.type === 'FOREIGN KEY') {
      con.columns.forEach((c) => fkSet.add(c))
    } else if (con.type === 'CHECK') {
      con.columns.forEach((c) => {
        const list = checksByCol.get(c) || []
        list.push(con.definition)
        checksByCol.set(c, list)
      })
    }
  }

  const columns: TableColumnSchema[] = colRes.rows.map((col) => ({
    position: Number(col.position),
    name: col.name,
    dataType: col.data_type,
    notNull: Boolean(col.not_null),
    defaultValue: col.default_value,
    isPrimaryKey: pkSet.has(col.name),
    isUnique: uniqueSet.has(col.name),
    isForeignKey: fkSet.has(col.name),
    checkExpressions: checksByCol.get(col.name) || [],
  }))

  return {
    tableName: safeName,
    columns,
    constraints,
    primaryKeyColumns: Array.from(pkSet),
  }
}

export const fetchSourceWithCtid = async (tableName: string): Promise<any[]> => {
  const db = getDb()
  const safeTable = tableName.replace(/[^a-zA-Z0-9_]/g, '')
  const res = await db.query(`SELECT ctid::text AS _ctid, * FROM "${safeTable}";`)
  return res.rows
}

export const fetchMatchingCtids = async (
  tableName: string,
  whereSql: string | null
): Promise<Set<string>> => {
  const db = getDb()
  const safeTable = tableName.replace(/[^a-zA-Z0-9_]/g, '')
  const query = whereSql
    ? `SELECT ctid::text AS _ctid FROM "${safeTable}" WHERE ${whereSql};`
    : `SELECT ctid::text AS _ctid FROM "${safeTable}";`

  const res = await db.query<{ _ctid: string }>(query)
  return new Set(res.rows.map((r) => r._ctid))
}