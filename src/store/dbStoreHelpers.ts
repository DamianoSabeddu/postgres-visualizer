import type {
    GroupByPipelineSnapshot,
    TableSchema,
    TableSnapshot,
} from '../services/db'
import type { GroupByAnalysis } from '../services/ast'
import type { ConceptChallenge, ValidationContext } from '../curriculum'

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

const COMPLETED_CHALLENGES_STORAGE_KEY = 'postgres-visualizer:completed-challenges'

export const loadCompletedChallenges = (): Set<string> => {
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

export const saveCompletedChallenges = (ids: Set<string>): void => {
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

export const collectNewlyCompletedChallenges = (
    challenges: ConceptChallenge[] | undefined,
    alreadyCompleted: Set<string>,
    ctx: ValidationContext
): string[] => {
    if (!challenges || challenges.length === 0) return []
    const newlyCompleted: string[] = []
    for (const challenge of challenges) {
        if (!challenge.validate || alreadyCompleted.has(challenge.id)) {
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
    return newlyCompleted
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

export const computeRowDiffs = (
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

export const computeMultiTableDmlDiffs = (params: {
    targetTable: string
    targetDiffs: RowDiff[]
    publicTables: string[]
    beforeTablesSnapshots: Record<string, TableSnapshot>
    afterTablesData: Record<string, TableSnapshot>
    beforeTablesSchemas: Record<string, TableSchema>
    afterTablesSchemas: Record<string, TableSchema>
}): Record<string, RowDiff[]> => {
    const {
        targetTable,
        targetDiffs,
        publicTables,
        beforeTablesSnapshots,
        afterTablesData,
        beforeTablesSchemas,
        afterTablesSchemas,
    } = params

    const allDiffTables = new Set([
        ...Object.keys(beforeTablesSnapshots),
        ...publicTables,
    ])
    const nextTablesDmlDiffs: Record<string, RowDiff[]> = {}

    for (const tbl of allDiffTables) {
        const bRows = beforeTablesSnapshots[tbl]?.rows ?? []
        const aRows = afterTablesData[tbl]?.rows ?? []
        const tblPkCols =
            afterTablesSchemas[tbl]?.primaryKeyColumns ||
            beforeTablesSchemas[tbl]?.primaryKeyColumns ||
            []
        const tblDiffs =
            tbl === targetTable
                ? targetDiffs
                : computeRowDiffs(bRows, aRows, tblPkCols, 'update')
        if (tblDiffs.some((d) => d.status !== 'unchanged')) {
            nextTablesDmlDiffs[tbl] = tblDiffs
        }
    }

    return nextTablesDmlDiffs
}

export const buildFallbackGroupBySnapshot = (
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
