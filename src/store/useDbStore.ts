import { defineStore } from 'pinia'
import { ref } from 'vue'
import {
    initDb,
    executeSql,
    executeMultiSql,
    resetDatabase,
    fetchMatchingCtids,
    fetchPublicTables,
    fetchAllTableSchemas,
    fetchAllTableSnapshots,
    fetchForeignKeys,
    fetchGroupByPipelineSnapshot,
    type ForeignKeyRelation,
    type GroupByPipelineSnapshot,
    type TableSchema,
    type TableSnapshot,
} from '../services/db'
import {
    analyzeSql,
    type GroupByAnalysis,
    type JoinAnalysis,
    type QueryMetadata,
} from '../services/ast'
import {
    ROADMAP_CONCEPTS,
    type ConceptConfig,
    type ValidationContext,
} from '../curriculum'

export type RowDiffStatus = 'unchanged' | 'inserted' | 'updated' | 'deleted'

export interface CellChange {
    before: any
    after: any
}

export interface RowDiff {
    status: RowDiffStatus
    ctid: string
    previousCtid: string | null
    row: Record<string, any>
    changedColumns: Record<string, CellChange>
}

export type ViolatedConstraintType = 'UNIQUE' | 'NOT NULL' | 'CHECK' | 'FOREIGN KEY' | null

export interface DbErrorInfo {
    message: string
    code: string | null
    detail: string | null
    constraint: string | null
    column: string | null
    violatedConstraintType: ViolatedConstraintType
    friendlyExplanation: string | null
}

const INITIAL_CONCEPT = ROADMAP_CONCEPTS[0]!
const COMPLETED_CHALLENGES_STORAGE_KEY = 'postgres-visualizer:completed-challenges'

const loadCompletedChallenges = (): Set<string> => {
    if (typeof window === 'undefined') return new Set()
    try {
        const raw = window.localStorage.getItem(COMPLETED_CHALLENGES_STORAGE_KEY)
        if (!raw) return new Set()
        const parsed = JSON.parse(raw)
        if (!Array.isArray(parsed)) return new Set()
        return new Set(parsed.filter((item): item is string => typeof item === 'string'))
    } catch {
        return new Set()
    }
}

const saveCompletedChallenges = (ids: Set<string>): void => {
    if (typeof window === 'undefined') return
    try {
        window.localStorage.setItem(
            COMPLETED_CHALLENGES_STORAGE_KEY,
            JSON.stringify(Array.from(ids))
        )
    } catch {
        // Ignora eventuali errori di quota o storage non disponibile
    }
}

const mapPostgresErrorType = (code: string | null): ViolatedConstraintType => {
    switch (code) {
        case '23505':
            return 'UNIQUE'
        case '23502':
            return 'NOT NULL'
        case '23514':
            return 'CHECK'
        case '23503':
        case '23001':
            return 'FOREIGN KEY'
        default:
            return null
    }
}

const extractConstraintName = (err: any): string | null => {
    if (typeof err?.constraint === 'string' && err.constraint.trim()) {
        return err.constraint.trim()
    }
    const text = `${err?.message || ''} ${err?.detail || ''}`
    const match = text.match(/constraint\s+"([^"]+)"/i)
    return match?.[1] ?? null
}

const buildFriendlyErrorExplanation = (
    code: string | null,
    message: string,
    detail: string | null
): string | null => {
    if (code === '42803') {
        if (/aggregate functions are not allowed in where/i.test(message)) {
            return 'Errore di ordine di esecuzione (SQLSTATE 42803): non puoi usare una funzione di aggregazione (come COUNT, SUM o AVG) dentro WHERE, perché WHERE viene eseguita allo Step 3 sulle singole righe, prima che GROUP BY crei i bucket. Sposta questa condizione nella clausola HAVING (Step 6).'
        }
        if (/must appear in the group by clause/i.test(message)) {
            const colMatch = message.match(/column\s+"([^"]+)"/i)
            const colLabel = colMatch?.[1]
            return colLabel
                ? `Errore di raggruppamento (SQLSTATE 42803): la colonna "${colLabel}" compare nella SELECT ma manca nel GROUP BY e non è dentro una funzione di aggregazione. Ogni colonna non aggregata deve definire i bucket nel GROUP BY, altrimenti PostgreSQL non sa quale valore mostrare per il gruppo.`
                : 'Errore di raggruppamento (SQLSTATE 42803): una colonna presente nella SELECT non è elencata nel GROUP BY né avvolta in una funzione di aggregazione (come COUNT, SUM o AVG). Ogni colonna non aggregata deve definire i bucket del GROUP BY.'
        }
        return 'Errore di raggruppamento (SQLSTATE 42803): verifica che tutte le colonne non aggregate della SELECT compaiano nel GROUP BY e che i filtri sulle aggregazioni siano scritti in HAVING (Step 6) e non in WHERE (Step 3).'
    }

    if (code !== '23503' && code !== '23001') return null

    const combined = `${message} ${detail || ''}`
    if (
        code === '23001' ||
        /referenced from table/i.test(combined) ||
        /update or delete on table/i.test(message)
    ) {
        const childMatch =
            detail?.match(/referenced from table\s+"([^"]+)"/i) ??
            message.match(/on table\s+"([^"]+)"\s*$/i)
        const childTable = childMatch?.[1]
        return childTable
            ? `Operazione bloccata dalla Chiave Esterna (ON DELETE RESTRICT / NO ACTION): la riga è ancora collegata ad almeno una riga nella tabella "${childTable}". Elimina o scollega prima i dati dipendenti.`
            : 'Operazione bloccata dalla Chiave Esterna (ON DELETE RESTRICT / NO ACTION): la riga è ancora collegata ad almeno una riga in una tabella figlia. Elimina o scollega prima i dati dipendenti.'
    }

    const parentMatch = detail?.match(/is not present in table\s+"([^"]+)"/i)
    const parentTable = parentMatch?.[1]
    return parentTable
        ? `Operazione bloccata dalla Chiave Esterna (Integrità Referenziale): il valore inserito nella colonna di collegamento non esiste nella tabella padre "${parentTable}". Inserisci prima la riga nella tabella padre (ordine Top-Down) oppure usa un id già esistente.`
        : 'Operazione bloccata dalla Chiave Esterna (Integrità Referenziale): il valore inserito nella colonna di collegamento non esiste nella tabella padre. Inserisci prima la riga padre (ordine Top-Down) oppure usa un id esistente.'
}

const parseDbError = (err: any): DbErrorInfo => {
    const code = typeof err?.code === 'string' ? err.code : null
    const message = err?.message || 'Errore durante l’esecuzione della query.'
    const detail = typeof err?.detail === 'string' ? err.detail : null
    return {
        message,
        code,
        detail,
        constraint: extractConstraintName(err),
        column: typeof err?.column === 'string' ? err.column : null,
        violatedConstraintType: mapPostgresErrorType(code),
        friendlyExplanation: buildFriendlyErrorExplanation(code, message, detail),
    }
}

const buildPrimaryKeySignature = (row: Record<string, any>, pkCols: string[]): string | null => {
    if (pkCols.length === 0) return null
    return pkCols.map((col) => JSON.stringify(row[col])).join('::')
}

const computeCellChanges = (
    before: Record<string, any>,
    after: Record<string, any>
): Record<string, CellChange> => {
    const changes: Record<string, CellChange> = {}
    const keys = new Set([...Object.keys(before), ...Object.keys(after)])
    for (const key of keys) {
        if (key === '_ctid') continue
        if (JSON.stringify(before[key]) !== JSON.stringify(after[key])) {
            changes[key] = { before: before[key], after: after[key] }
        }
    }
    return changes
}

const computeRowDiffs = (
    beforeRows: Record<string, any>[],
    afterRows: Record<string, any>[],
    pkColumns: string[],
    statementType: string
): RowDiff[] => {
    const afterByCtid = new Map<string, Record<string, any>>()
    for (const r of afterRows) {
        afterByCtid.set(r._ctid, r)
    }

    const beforeByCtid = new Map<string, Record<string, any>>()
    for (const r of beforeRows) {
        beforeByCtid.set(r._ctid, r)
    }

    const diffs: RowDiff[] = []
    const removedCandidates: Record<string, any>[] = []
    const addedCandidates: Record<string, any>[] = []

    // Passaggio 1: righe con identico _ctid (invariate) vs candidate a modifica/eliminazione/inserimento
    for (const bRow of beforeRows) {
        if (afterByCtid.has(bRow._ctid)) {
            diffs.push({
                status: 'unchanged',
                ctid: bRow._ctid,
                previousCtid: null,
                row: afterByCtid.get(bRow._ctid)!,
                changedColumns: {},
            })
        } else {
            removedCandidates.push(bRow)
        }
    }

    for (const aRow of afterRows) {
        if (!beforeByCtid.has(aRow._ctid)) {
            addedCandidates.push(aRow)
        }
    }

    // Passaggio 2: incrocio per Primary Key per rilevare UPDATE (MVCC sposta il ctid)
    const matchedRemovedIndexes = new Set<number>()
    const matchedAddedIndexes = new Set<number>()

    if (pkColumns.length > 0 && removedCandidates.length > 0 && addedCandidates.length > 0) {
        const removedByPk = new Map<string, number>()
        removedCandidates.forEach((row, idx) => {
            const sig = buildPrimaryKeySignature(row, pkColumns)
            if (sig) removedByPk.set(sig, idx)
        })

        addedCandidates.forEach((aRow, aIdx) => {
            const sig = buildPrimaryKeySignature(aRow, pkColumns)
            if (sig && removedByPk.has(sig)) {
                const bIdx = removedByPk.get(sig)!
                const bRow = removedCandidates[bIdx]!
                matchedRemovedIndexes.add(bIdx)
                matchedAddedIndexes.add(aIdx)

                diffs.push({
                    status: 'updated',
                    ctid: aRow._ctid,
                    previousCtid: bRow._ctid,
                    row: aRow,
                    changedColumns: computeCellChanges(bRow, aRow),
                })
            }
        })
    } else if (
        statementType === 'update' &&
        removedCandidates.length === 1 &&
        addedCandidates.length === 1
    ) {
        const bRow = removedCandidates[0]!
        const aRow = addedCandidates[0]!
        matchedRemovedIndexes.add(0)
        matchedAddedIndexes.add(0)
        diffs.push({
            status: 'updated',
            ctid: aRow._ctid,
            previousCtid: bRow._ctid,
            row: aRow,
            changedColumns: computeCellChanges(bRow, aRow),
        })
    }

    // Righe rimaste solo nel "prima" -> DELETED (ghost rows)
    removedCandidates.forEach((bRow, idx) => {
        if (!matchedRemovedIndexes.has(idx)) {
            diffs.push({
                status: 'deleted',
                ctid: bRow._ctid,
                previousCtid: bRow._ctid,
                row: bRow,
                changedColumns: {},
            })
        }
    })

    // Righe rimaste solo nel "dopo" -> INSERTED
    addedCandidates.forEach((aRow, idx) => {
        if (!matchedAddedIndexes.has(idx)) {
            diffs.push({
                status: 'inserted',
                ctid: aRow._ctid,
                previousCtid: null,
                row: aRow,
                changedColumns: {},
            })
        }
    })

    return diffs
}

export const useDbStore = defineStore('db', () => {
    const isReady = ref(false)
    const isBooting = ref(false)

    const activeConcept = ref<ConceptConfig>(INITIAL_CONCEPT)
    const activeTable = ref<string>(INITIAL_CONCEPT.defaultTable)
    const activeQuery = ref<string>(INITIAL_CONCEPT.starterQuery)

    const publicTables = ref<string[]>([])
    const activeSchema = ref<TableSchema | null>(null)
    const previousSchema = ref<TableSchema | null>(null)

    const tablesData = ref<Record<string, TableSnapshot>>({})
    const tablesSchemas = ref<Record<string, TableSchema>>({})
    const foreignKeys = ref<ForeignKeyRelation[]>([])
    const tablesDmlDiffs = ref<Record<string, RowDiff[]>>({})

    const sourceRows = ref<any[]>([])
    const results = ref<any[]>([])
    const matchedCtids = ref<Set<string>>(new Set())
    const dmlDiffs = ref<RowDiff[]>([])
    const affectedRows = ref<number | null>(null)

    const currentError = ref<string | null>(null)
    const dbError = ref<DbErrorInfo | null>(null)
    const queryMeta = ref<QueryMetadata | null>(null)
    const joinAnalysis = ref<JoinAnalysis | null>(null)
    const groupByAnalysis = ref<GroupByAnalysis | null>(null)
    const groupByPipelineSnapshot = ref<GroupByPipelineSnapshot | null>(null)
    const lastExecutedSql = ref<string>('')
    const executionId = ref<number>(0)
    const completedChallengeIds = ref<Set<string>>(loadCompletedChallenges())

    const isChallengeCompleted = (challengeId: string): boolean => {
        return completedChallengeIds.value.has(challengeId)
    }

    const evaluateChallenges = (ctx: ValidationContext) => {
        const challenges = activeConcept.value.challenges
        if (!challenges || challenges.length === 0) return

        const newlyCompleted: string[] = []
        for (const challenge of challenges) {
            if (!challenge.validate || completedChallengeIds.value.has(challenge.id)) {
                continue
            }
            try {
                if (challenge.validate(ctx)) {
                    newlyCompleted.push(challenge.id)
                }
            } catch {
                // Evita che un errore di validazione blocchi il flusso della query
            }
        }

        if (newlyCompleted.length > 0) {
            const updated = new Set(completedChallengeIds.value)
            for (const id of newlyCompleted) {
                updated.add(id)
            }
            completedChallengeIds.value = updated
            saveCompletedChallenges(updated)
        }
    }

    const clearError = () => {
        currentError.value = null
        dbError.value = null
    }

    const setError = (info: DbErrorInfo) => {
        dbError.value = info
        currentError.value = info.message
    }

    const resetMultiTableState = () => {
        tablesData.value = {}
        tablesSchemas.value = {}
        foreignKeys.value = []
        tablesDmlDiffs.value = {}
        joinAnalysis.value = null
        groupByAnalysis.value = null
        groupByPipelineSnapshot.value = null
        lastExecutedSql.value = ''
    }

    const buildFallbackGroupBySnapshot = (
        rows: Record<string, any>[],
        matched: Set<string>,
        analysis: GroupByAnalysis
    ): GroupByPipelineSnapshot => {
        const preWhereRows: Record<string, any>[] = []
        const postWhereRows: Record<string, any>[] = []
        const excludedWhereRows: Record<string, any>[] = []
        const postWhereGroupKeys: Record<string, any>[] = []
        const excludedWhereGroupKeys: Record<string, any>[] = []

        for (const row of rows) {
            const ctid = typeof row._ctid === 'string' ? row._ctid : ''
            const cleanRow: Record<string, any> = {}
            for (const [k, v] of Object.entries(row)) {
                if (k === '_ctid') continue
                cleanRow[k] = v
            }
            const keyMap: Record<string, any> = {}
            for (const col of analysis.groupByColumns) {
                const bare = col.includes('.') ? col.split('.').pop()! : col
                keyMap[col] = col in cleanRow ? cleanRow[col] : cleanRow[bare]
            }
            preWhereRows.push(cleanRow)

            const passed = !analysis.hasWhere || matched.has(ctid)
            if (passed) {
                postWhereRows.push(cleanRow)
                postWhereGroupKeys.push(keyMap)
            } else {
                excludedWhereRows.push(cleanRow)
                excludedWhereGroupKeys.push(keyMap)
            }
        }

        return {
            preWhereRows,
            postWhereRows,
            excludedWhereRows,
            postWhereGroupKeys,
            excludedWhereGroupKeys,
            admittedHavingKeys: null,
        }
    }

    const refreshCatalogAndSource = async (tableName: string) => {
        const tables = await fetchPublicTables()
        publicTables.value = tables

        const [schemas, snapshots, fks] = await Promise.all([
            fetchAllTableSchemas(tables),
            fetchAllTableSnapshots(tables),
            fetchForeignKeys(),
        ])

        tablesSchemas.value = schemas
        tablesData.value = snapshots
        foreignKeys.value = fks

        const exists = tables.includes(tableName)
        if (exists) {
            activeSchema.value = schemas[tableName] ?? null
            sourceRows.value = snapshots[tableName]?.rows ?? []
        } else {
            activeSchema.value = null
            sourceRows.value = []
        }
    }

    const runQuery = async (sqlString: string, options?: { skipValidation?: boolean }) => {
        if (!isReady.value) return
        executionId.value += 1

        const { meta, error } = analyzeSql(sqlString)
        if (error || !meta) {
            setError({
                message: error || 'Errore di parsing SQL.',
                code: null,
                detail: null,
                constraint: null,
                column: null,
                violatedConstraintType: null,
                friendlyExplanation: null,
            })
            results.value = []
            matchedCtids.value = new Set()
            dmlDiffs.value = []
            tablesDmlDiffs.value = {}
            affectedRows.value = null
            queryMeta.value = null
            joinAnalysis.value = null
            groupByAnalysis.value = null
            groupByPipelineSnapshot.value = null
            lastExecutedSql.value = sqlString
            return
        }

        queryMeta.value = meta
        lastExecutedSql.value = sqlString
        const targetTable = meta.tables[0] || activeTable.value

        // Snapshot preventivo per diff DDL / DML (anche su tabelle collegate da FK)
        let beforeRows: Record<string, any>[] = []
        let beforeSchema: TableSchema | null = null
        let beforeTablesSnapshots: Record<string, TableSnapshot> = {}
        let beforeTablesSchemas: Record<string, TableSchema> = {}

        if (meta.operationCategory === 'dml' || meta.operationCategory === 'ddl') {
            try {
                const currentTables = await fetchPublicTables()
                beforeTablesSchemas = await fetchAllTableSchemas(currentTables)
                beforeSchema = beforeTablesSchemas[targetTable] ?? null
                if (meta.operationCategory === 'dml') {
                    beforeTablesSnapshots = await fetchAllTableSnapshots(currentTables)
                    beforeRows = beforeTablesSnapshots[targetTable]?.rows ?? []
                }
            } catch {
                beforeRows = []
                beforeSchema = null
                beforeTablesSnapshots = {}
                beforeTablesSchemas = {}
            }
        }

        try {
            let queryRows: Record<string, any>[] = []
            let queryFields: string[] = []
            let queryAffected: number | null = null

            if (meta.isMultiStatement) {
                const multiRes = await executeMultiSql(sqlString)
                const lastRes =
                    Array.isArray(multiRes) && multiRes.length > 0
                        ? multiRes[multiRes.length - 1]
                        : null
                queryRows = (lastRes?.rows as Record<string, any>[]) || []
                queryFields = Array.isArray(lastRes?.fields)
                    ? lastRes.fields.map((f) => f.name)
                    : []
            } else {
                const res = await executeSql(sqlString)
                queryRows = (res.rows as Record<string, any>[]) || []
                queryFields = Array.isArray(res.fields)
                    ? res.fields.map((f) => f.name)
                    : []
                queryAffected = typeof res.affectedRows === 'number' ? res.affectedRows : null
            }

            clearError()
            results.value = queryRows
            affectedRows.value = queryAffected

            if (meta.statementType === 'drop table') {
                previousSchema.value = beforeSchema
                dmlDiffs.value = []
                tablesDmlDiffs.value = {}
                matchedCtids.value = new Set()
                joinAnalysis.value = null
                groupByAnalysis.value = null
                groupByPipelineSnapshot.value = null
                await refreshCatalogAndSource(activeTable.value)
                if (targetTable === activeTable.value) {
                    activeSchema.value = null
                    sourceRows.value = []
                }
                if (!options?.skipValidation) {
                    evaluateChallenges({
                        rows: queryRows,
                        fields: queryFields,
                        schema: activeSchema.value,
                        tables: publicTables.value,
                        lastErrorSqlState: null,
                        lastSql: sqlString,
                        sourceRows: sourceRows.value,
                        tablesData: tablesData.value,
                        tablesSchemas: tablesSchemas.value,
                        foreignKeys: foreignKeys.value,
                        joinAnalysis: null,
                        groupByAnalysis: null,
                    })
                }
                return
            }

            activeTable.value = targetTable
            previousSchema.value = meta.operationCategory === 'ddl' ? beforeSchema : null
            await refreshCatalogAndSource(targetTable)

            if (meta.statementType === 'select') {
                dmlDiffs.value = []
                tablesDmlDiffs.value = {}
                joinAnalysis.value = meta.joinAnalysis
                groupByAnalysis.value = meta.groupByAnalysis
                if (meta.joinAnalysis) {
                    matchedCtids.value = new Set()
                } else {
                    try {
                        matchedCtids.value = await fetchMatchingCtids(targetTable, meta.whereSql)
                    } catch {
                        matchedCtids.value = new Set()
                    }
                }

                if (meta.groupByAnalysis) {
                    if (meta.groupByAnalysis.pipelineSql) {
                        try {
                            groupByPipelineSnapshot.value = await fetchGroupByPipelineSnapshot({
                                fromJoinSql: meta.groupByAnalysis.pipelineSql.fromJoinSql,
                                whereSql: meta.groupByAnalysis.pipelineSql.whereSql,
                                havingSql: meta.groupByAnalysis.pipelineSql.havingSql,
                                groupByColumns: meta.groupByAnalysis.groupByColumns,
                                groupByExprSqls: meta.groupByAnalysis.pipelineSql.groupByExprSqls,
                            })
                        } catch {
                            groupByPipelineSnapshot.value = meta.joinAnalysis
                                ? null
                                : buildFallbackGroupBySnapshot(
                                      sourceRows.value,
                                      matchedCtids.value,
                                      meta.groupByAnalysis
                                  )
                        }
                    } else {
                        groupByPipelineSnapshot.value = meta.joinAnalysis
                            ? null
                            : buildFallbackGroupBySnapshot(
                                  sourceRows.value,
                                  matchedCtids.value,
                                  meta.groupByAnalysis
                              )
                    }
                } else {
                    groupByPipelineSnapshot.value = null
                }
            } else if (meta.operationCategory === 'dml') {
                matchedCtids.value = new Set()
                joinAnalysis.value = null
                groupByAnalysis.value = null
                groupByPipelineSnapshot.value = null
                const pkCols = activeSchema.value?.primaryKeyColumns || beforeSchema?.primaryKeyColumns || []
                dmlDiffs.value = computeRowDiffs(beforeRows, sourceRows.value, pkCols, meta.statementType)

                const allDiffTables = new Set([
                    ...Object.keys(beforeTablesSnapshots),
                    ...publicTables.value,
                ])
                const nextTablesDmlDiffs: Record<string, RowDiff[]> = {}
                for (const tbl of allDiffTables) {
                    const bRows = beforeTablesSnapshots[tbl]?.rows ?? []
                    const aRows = tablesData.value[tbl]?.rows ?? []
                    const tblPkCols =
                        tablesSchemas.value[tbl]?.primaryKeyColumns ||
                        beforeTablesSchemas[tbl]?.primaryKeyColumns ||
                        []
                    const tblDiffs =
                        tbl === targetTable
                            ? dmlDiffs.value
                            : computeRowDiffs(bRows, aRows, tblPkCols, 'update')
                    if (tblDiffs.some((d) => d.status !== 'unchanged')) {
                        nextTablesDmlDiffs[tbl] = tblDiffs
                    }
                }
                tablesDmlDiffs.value = nextTablesDmlDiffs
            } else {
                matchedCtids.value = new Set()
                dmlDiffs.value = []
                tablesDmlDiffs.value = {}
                joinAnalysis.value = null
                groupByAnalysis.value = null
                groupByPipelineSnapshot.value = null
            }

            if (!options?.skipValidation) {
                evaluateChallenges({
                    rows: queryRows,
                    fields: queryFields,
                    schema: activeSchema.value,
                    tables: publicTables.value,
                    lastErrorSqlState: null,
                    lastSql: sqlString,
                    sourceRows: sourceRows.value,
                    tablesData: tablesData.value,
                    tablesSchemas: tablesSchemas.value,
                    foreignKeys: foreignKeys.value,
                    joinAnalysis: joinAnalysis.value,
                    groupByAnalysis: groupByAnalysis.value,
                })
            }
        } catch (err: any) {
            const errInfo = parseDbError(err)
            setError(errInfo)
            results.value = []
            matchedCtids.value = new Set()
            dmlDiffs.value = []
            tablesDmlDiffs.value = {}
            affectedRows.value = null
            joinAnalysis.value = null
            groupByPipelineSnapshot.value = null
            // Preserva groupByAnalysis dall'AST su qualsiasi errore DB per illuminare la fase bloccata
            groupByAnalysis.value = meta.groupByAnalysis ?? null

            if (!options?.skipValidation) {
                evaluateChallenges({
                    rows: [],
                    fields: [],
                    schema: beforeSchema ?? activeSchema.value,
                    tables: publicTables.value,
                    lastErrorSqlState: errInfo.code,
                    lastSql: sqlString,
                    sourceRows: sourceRows.value,
                    tablesData: tablesData.value,
                    tablesSchemas: tablesSchemas.value,
                    foreignKeys: foreignKeys.value,
                    joinAnalysis: null,
                    groupByAnalysis: groupByAnalysis.value,
                })
            }
        }
    }

    const bootDatabase = async () => {
        if (isReady.value || isBooting.value) return
        isBooting.value = true
        try {
            resetMultiTableState()
            await initDb(activeConcept.value.seedSql)
            activeTable.value = activeConcept.value.defaultTable
            isReady.value = true
            if (activeQuery.value.trim()) {
                await runQuery(activeQuery.value, { skipValidation: true })
            } else {
                await refreshCatalogAndSource(activeTable.value)
            }
        } catch (err: any) {
            setError(parseDbError(err))
        } finally {
            isBooting.value = false
        }
    }

    const loadConcept = async (concept: ConceptConfig) => {
        if (!concept.available) return

        activeConcept.value = concept
        activeTable.value = concept.defaultTable
        activeQuery.value = concept.starterQuery
        previousSchema.value = null
        dmlDiffs.value = []
        affectedRows.value = null
        resetMultiTableState()

        if (!isReady.value) {
            await bootDatabase()
            return
        }

        try {
            await resetDatabase(concept.seedSql)
            if (concept.starterQuery.trim()) {
                await runQuery(concept.starterQuery, { skipValidation: true })
            } else {
                await refreshCatalogAndSource(activeTable.value)
            }
        } catch (err: any) {
            setError(parseDbError(err))
        }
    }

    const resetCurrentDataset = async () => {
        if (!isReady.value) return
        try {
            activeTable.value = activeConcept.value.defaultTable
            activeQuery.value = activeConcept.value.starterQuery
            previousSchema.value = null
            dmlDiffs.value = []
            affectedRows.value = null
            resetMultiTableState()
            await resetDatabase(activeConcept.value.seedSql)
            if (activeConcept.value.starterQuery.trim()) {
                await runQuery(activeConcept.value.starterQuery, { skipValidation: true })
            } else {
                await refreshCatalogAndSource(activeTable.value)
            }
            clearError()
        } catch (err: any) {
            setError(parseDbError(err))
        }
    }

    return {
        isReady,
        isBooting,
        activeConcept,
        activeTable,
        activeQuery,
        publicTables,
        activeSchema,
        previousSchema,
        tablesData,
        tablesSchemas,
        foreignKeys,
        tablesDmlDiffs,
        sourceRows,
        results,
        matchedCtids,
        dmlDiffs,
        affectedRows,
        currentError,
        dbError,
        queryMeta,
        joinAnalysis,
        groupByAnalysis,
        groupByPipelineSnapshot,
        lastExecutedSql,
        executionId,
        completedChallengeIds,
        isChallengeCompleted,
        bootDatabase,
        loadConcept,
        resetCurrentDataset,
        runQuery,
    }
})