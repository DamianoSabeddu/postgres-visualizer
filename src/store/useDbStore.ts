import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import { currentLocale } from '../i18n'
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
    createParseErrorInfo,
    parseDbError,
    retranslateDbError,
    type DbErrorInfo,
    type ViolatedConstraintType,
} from '../services/sqlErrorCatalog'
import {
    getConceptById,
    getRoadmapConcepts,
    type ConceptConfig,
    type CurriculumLocale,
    type ValidationContext,
} from '../curriculum'
import {
    buildFallbackGroupBySnapshot,
    collectNewlyCompletedChallenges,
    computeMultiTableDmlDiffs,
    computeRowDiffs,
    loadCompletedChallenges,
    saveCompletedChallenges,
    type CellChange,
    type RowDiff,
    type RowDiffStatus,
} from './dbStoreHelpers'

export type {
    CellChange,
    DbErrorInfo,
    RowDiff,
    RowDiffStatus,
    ViolatedConstraintType,
}

export const useDbStore = defineStore('db', () => {
    const initialConcept = getRoadmapConcepts(currentLocale.value)[0]!

    const isReady = ref(false)
    const isBooting = ref(false)

    const activeConcept = ref<ConceptConfig>(initialConcept)
    const activeTable = ref<string>(initialConcept.defaultTable)
    const activeQuery = ref<string>(initialConcept.starterQuery)
    let localeSyncToken = 0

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
        const newlyCompleted = collectNewlyCompletedChallenges(
            activeConcept.value.challenges,
            completedChallengeIds.value,
            ctx
        )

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

        const { meta, error, errorKind, rawErrorMessage } = analyzeSql(sqlString)
        if (error || !meta) {
            setError(createParseErrorInfo(error, errorKind, rawErrorMessage))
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
                tablesDmlDiffs.value = computeMultiTableDmlDiffs({
                    targetTable,
                    targetDiffs: dmlDiffs.value,
                    publicTables: publicTables.value,
                    beforeTablesSnapshots,
                    afterTablesData: tablesData.value,
                    beforeTablesSchemas,
                    afterTablesSchemas: tablesSchemas.value,
                })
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

    const syncLocale = async (nextLocale: CurriculumLocale) => {
        const token = ++localeSyncToken

        if (dbError.value) {
            setError(retranslateDbError(dbError.value))
        }

        const localizedConcept = getConceptById(activeConcept.value.id, nextLocale)
        if (!localizedConcept) return

        const seedChanged =
            activeConcept.value.seedSql.trim() !== localizedConcept.seedSql.trim()

        if (!seedChanged) {
            activeConcept.value = localizedConcept
            return
        }

        activeConcept.value = localizedConcept
        activeTable.value = localizedConcept.defaultTable
        activeQuery.value = localizedConcept.starterQuery
        previousSchema.value = null
        dmlDiffs.value = []
        affectedRows.value = null
        resetMultiTableState()
        clearError()

        if (!isReady.value) return

        try {
            await resetDatabase(localizedConcept.seedSql)
            if (token !== localeSyncToken) return
            if (localizedConcept.starterQuery.trim()) {
                await runQuery(localizedConcept.starterQuery, { skipValidation: true })
            } else {
                await refreshCatalogAndSource(activeTable.value)
            }
        } catch (err: any) {
            if (token !== localeSyncToken) return
            setError(parseDbError(err))
        }
    }

    watch(currentLocale, (nextLocale) => {
        void syncLocale(nextLocale)
    })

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
        syncLocale,
    }
})
