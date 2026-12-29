import { PGlite } from '@electric-sql/pglite'

export type ConstraintType = 'PRIMARY KEY' | 'UNIQUE' | 'CHECK' | 'FOREIGN KEY'

export type ForeignKeyAction =
  | 'NO ACTION'
  | 'RESTRICT'
  | 'CASCADE'
  | 'SET NULL'
  | 'SET DEFAULT'

export interface ForeignKeyRelation {
  constraintName: string
  sourceTable: string
  sourceColumns: string[]
  targetTable: string
  targetColumns: string[]
  onDelete: ForeignKeyAction
  onUpdate: ForeignKeyAction
}

export interface TableSnapshot {
  tableName: string
  fields: string[]
  rows: Record<string, any>[]
}

export interface GroupByPipelineSnapshot {
  preWhereRows: Record<string, any>[]
  postWhereRows: Record<string, any>[]
  excludedWhereRows: Record<string, any>[]
  postWhereGroupKeys: Record<string, any>[]
  excludedWhereGroupKeys?: Record<string, any>[]
  admittedHavingKeys: string[] | null
}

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

const mapForeignKeyAction = (code: string): ForeignKeyAction => {
  switch (code) {
    case 'r':
      return 'RESTRICT'
    case 'c':
      return 'CASCADE'
    case 'n':
      return 'SET NULL'
    case 'd':
      return 'SET DEFAULT'
    case 'a':
    default:
      return 'NO ACTION'
  }
}

const parsePgTextArray = (raw: unknown): string[] => {
  if (Array.isArray(raw)) {
    return raw.map((item) => String(item))
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim()
    if (trimmed === '{}' || trimmed === '') return []
    if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
      const inner = trimmed.slice(1, -1)
      const result: string[] = []
      let current = ''
      let inQuotes = false
      let escaped = false
      for (let i = 0; i < inner.length; i++) {
        const ch = inner[i]!
        if (escaped) {
          current += ch
          escaped = false
        } else if (ch === '\\') {
          escaped = true
        } else if (ch === '"') {
          inQuotes = !inQuotes
        } else if (ch === ',' && !inQuotes) {
          result.push(current)
          current = ''
        } else {
          current += ch
        }
      }
      result.push(current)
      return result
    }
  }
  return []
}

const quoteIdentifier = (identifier: string): string => {
  return `"${identifier.replace(/"/g, '""')}"`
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
    columns: string[] | string
  }>(
    `
    SELECT
      con.conname AS name,
      con.contype::text AS type,
      pg_catalog.pg_get_constraintdef(con.oid) AS definition,
      ARRAY(
        SELECT att.attname::text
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
      columns: parsePgTextArray(row.columns),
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

export const fetchForeignKeys = async (): Promise<ForeignKeyRelation[]> => {
  const db = getDb()
  const res = await db.query<{
    constraint_name: string
    source_table: string
    source_columns: string[] | string
    target_table: string
    target_columns: string[] | string
    on_delete_code: string
    on_update_code: string
  }>(`
    SELECT
      con.conname AS constraint_name,
      src_c.relname AS source_table,
      ARRAY(
        SELECT att.attname::text
        FROM unnest(con.conkey) WITH ORDINALITY AS k(attnum, ord)
        JOIN pg_catalog.pg_attribute att
          ON att.attrelid = con.conrelid AND att.attnum = k.attnum
        ORDER BY k.ord
      ) AS source_columns,
      tgt_c.relname AS target_table,
      ARRAY(
        SELECT att.attname::text
        FROM unnest(con.confkey) WITH ORDINALITY AS k(attnum, ord)
        JOIN pg_catalog.pg_attribute att
          ON att.attrelid = con.confrelid AND att.attnum = k.attnum
        ORDER BY k.ord
      ) AS target_columns,
      con.confdeltype::text AS on_delete_code,
      con.confupdtype::text AS on_update_code
    FROM pg_catalog.pg_constraint con
    JOIN pg_catalog.pg_class src_c ON src_c.oid = con.conrelid
    JOIN pg_catalog.pg_namespace src_n ON src_n.oid = src_c.relnamespace
    JOIN pg_catalog.pg_class tgt_c ON tgt_c.oid = con.confrelid
    JOIN pg_catalog.pg_namespace tgt_n ON tgt_n.oid = tgt_c.relnamespace
    WHERE con.contype = 'f'
      AND src_n.nspname = 'public'
      AND tgt_n.nspname = 'public'
    ORDER BY src_c.relname, con.conname;
  `)

  return res.rows.map((row) => ({
    constraintName: row.constraint_name,
    sourceTable: row.source_table,
    sourceColumns: parsePgTextArray(row.source_columns),
    targetTable: row.target_table,
    targetColumns: parsePgTextArray(row.target_columns),
    onDelete: mapForeignKeyAction(row.on_delete_code),
    onUpdate: mapForeignKeyAction(row.on_update_code),
  }))
}

export const fetchTableSnapshot = async (tableName: string): Promise<TableSnapshot> => {
  const db = getDb()
  const safeName = tableName.replace(/"/g, '')
  const res = await db.query<Record<string, any>>(
    `SELECT ctid::text AS _ctid, * FROM ${quoteIdentifier(safeName)};`
  )
  const fields = Array.isArray(res.fields)
    ? res.fields.map((f) => f.name).filter((name) => name !== '_ctid')
    : []

  return {
    tableName: safeName,
    fields,
    rows: res.rows,
  }
}

export const fetchAllTableSnapshots = async (
  tableNames?: string[]
): Promise<Record<string, TableSnapshot>> => {
  const tables = tableNames ?? (await fetchPublicTables())
  const snapshots: Record<string, TableSnapshot> = {}
  for (const tableName of tables) {
    snapshots[tableName] = await fetchTableSnapshot(tableName)
  }
  return snapshots
}

export const fetchAllTableSchemas = async (
  tableNames?: string[]
): Promise<Record<string, TableSchema>> => {
  const tables = tableNames ?? (await fetchPublicTables())
  const schemas: Record<string, TableSchema> = {}
  for (const tableName of tables) {
    const schema = await fetchTableSchema(tableName)
    if (schema) {
      schemas[tableName] = schema
    }
  }
  return schemas
}

export const fetchSourceWithCtid = async (tableName: string): Promise<any[]> => {
  const snapshot = await fetchTableSnapshot(tableName)
  return snapshot.rows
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

export const serializeGroupKeyValue = (val: unknown): string => {
  if (val === null || val === undefined) return '__PGV_NULL__'
  if (val instanceof Date) return `date:${val.toISOString()}`
  if (typeof val === 'boolean') return `bool:${val ? '1' : '0'}`
  if (typeof val === 'number') {
    return Number.isFinite(val) ? `num:${Object.is(val, -0) ? 0 : val}` : `str:${String(val)}`
  }
  if (typeof val === 'string') {
    const trimmed = val.trim()
    if (trimmed !== '' && /^-?\d+(?:\.\d+)?$/.test(trimmed)) {
      const parsed = Number(trimmed)
      if (Number.isFinite(parsed)) {
        return `num:${Object.is(parsed, -0) ? 0 : parsed}`
      }
    }
    return `str:${val}`
  }
  return `str:${String(val)}`
}

export const serializeGroupKeyTuple = (values: any[]): string => {
  if (values.length === 0) return '__ALL__'
  return values.map((val) => serializeGroupKeyValue(val)).join('\u001f')
}

export const fetchGroupByPipelineSnapshot = async (params: {
  fromJoinSql: string
  whereSql: string | null
  havingSql: string | null
  groupByColumns: string[]
  groupByExprSqls: string[]
}): Promise<GroupByPipelineSnapshot> => {
  const db = getDb()
  const { fromJoinSql, whereSql, havingSql, groupByColumns, groupByExprSqls } = params

  const extraProjections: string[] = []
  if (whereSql) {
    extraProjections.push(`((${whereSql}) IS TRUE) AS __pgv_where_ok`)
  }
  groupByExprSqls.forEach((exprSql, idx) => {
    extraProjections.push(`(${exprSql}) AS __pgv_gb_${idx}`)
  })

  const selectList =
    extraProjections.length > 0 ? `*, ${extraProjections.join(', ')}` : '*'
  const stageQuery = `SELECT ${selectList} ${fromJoinSql};`
  const stageRes = await db.query<Record<string, any>>(stageQuery)

  const preWhereRows: Record<string, any>[] = []
  const postWhereRows: Record<string, any>[] = []
  const excludedWhereRows: Record<string, any>[] = []
  const postWhereGroupKeys: Record<string, any>[] = []
  const excludedWhereGroupKeys: Record<string, any>[] = []

  for (const rawRow of stageRes.rows) {
    const passedWhere = whereSql ? rawRow.__pgv_where_ok === true : true
    const cleanRow: Record<string, any> = {}
    for (const [k, v] of Object.entries(rawRow)) {
      if (k.startsWith('__pgv_')) continue
      cleanRow[k] = v
    }

    const keyMap: Record<string, any> = {}
    groupByColumns.forEach((colLabel, idx) => {
      const gbKey = `__pgv_gb_${idx}`
      keyMap[colLabel] = gbKey in rawRow ? rawRow[gbKey] : cleanRow[colLabel]
    })

    preWhereRows.push(cleanRow)

    if (passedWhere) {
      postWhereRows.push(cleanRow)
      postWhereGroupKeys.push(keyMap)
    } else {
      excludedWhereRows.push(cleanRow)
      excludedWhereGroupKeys.push(keyMap)
    }
  }

  let admittedHavingKeys: string[] | null = null
  if (havingSql) {
    try {
      const whereClause = whereSql ? ` WHERE ${whereSql}` : ''
      if (groupByExprSqls.length > 0) {
        const gbSelects = groupByExprSqls
          .map((exprSql, idx) => `(${exprSql}) AS __pgv_gb_${idx}`)
          .join(', ')
        const gbClause = groupByExprSqls.join(', ')
        const havingQuery = `SELECT ${gbSelects} ${fromJoinSql}${whereClause} GROUP BY ${gbClause} HAVING ${havingSql};`
        const havingRes = await db.query<Record<string, any>>(havingQuery)
        admittedHavingKeys = havingRes.rows.map((r) =>
          serializeGroupKeyTuple(groupByExprSqls.map((_, idx) => r[`__pgv_gb_${idx}`]))
        )
      } else {
        const havingQuery = `SELECT 1 AS __pgv_whole_ok ${fromJoinSql}${whereClause} HAVING ${havingSql};`
        const havingRes = await db.query<Record<string, any>>(havingQuery)
        admittedHavingKeys = havingRes.rows.length > 0 ? ['__ALL__'] : []
      }
    } catch {
      admittedHavingKeys = null
    }
  }

  return {
    preWhereRows,
    postWhereRows,
    excludedWhereRows,
    postWhereGroupKeys,
    excludedWhereGroupKeys,
    admittedHavingKeys,
  }
}