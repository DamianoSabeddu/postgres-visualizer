import type { GroupByAnalysis, JoinAnalysis } from '../../services/ast'

export const sameSortedStrings = (actual: string[], expected: string[]): boolean => {
    if (actual.length !== expected.length) return false
    const a = [...actual].sort()
    const b = [...expected].sort()
    return a.every((val, idx) => val === b[idx])
}

export const sameExactStrings = (actual: string[], expected: string[]): boolean => {
    if (actual.length !== expected.length) return false
    return actual.every((val, idx) => val === expected[idx])
}

export const rowContainsAllStrings = (row: Record<string, any>, expected: string[]): boolean => {
    const values = Object.values(row)
        .filter((val) => val !== null && val !== undefined)
        .map((val) => String(val).trim())
    return expected.every((target) => values.includes(target))
}

export const rowHasNullValue = (row: Record<string, any>): boolean => {
    return Object.values(row).some((val) => val === null || val === undefined)
}

export const getJoinedTableSet = (joinAnalysis?: JoinAnalysis | null): Set<string> => {
    const set = new Set<string>()
    if (!joinAnalysis) return set
    set.add(joinAnalysis.baseTable.name.toLowerCase())
    for (const join of joinAnalysis.joins) {
        set.add(join.table.toLowerCase())
    }
    return set
}

export const rowMatchesLabelAndNumbers = (
    row: Record<string, any>,
    expectedLabel: string,
    expectedNumbers: number[]
): boolean => {
    const vals = Object.values(row)
    const hasLabel = vals.some(
        (v) => v !== null && v !== undefined && String(v).trim() === expectedLabel
    )
    if (!hasLabel) return false

    const numericVals: number[] = []
    for (const v of vals) {
        if (v === null || v === undefined || typeof v === 'boolean') continue
        const str = String(v).trim()
        if (!str || str === expectedLabel) continue
        const parsed = Number(str)
        if (!Number.isNaN(parsed)) {
            numericVals.push(parsed)
        }
    }

    const usedIndexes = new Set<number>()
    for (const target of expectedNumbers) {
        const idx = numericVals.findIndex(
            (num, i) => !usedIndexes.has(i) && Math.abs(num - target) < 0.01
        )
        if (idx === -1) return false
        usedIndexes.add(idx)
    }
    return true
}

export const hasGroupByColumnNamed = (
    analysis: GroupByAnalysis | null | undefined,
    columnName: string
): boolean => {
    if (!analysis) return false
    const target = columnName.toLowerCase()
    return analysis.groupByColumns.some((col) => {
        const clean = col.toLowerCase().replace(/"/g, '').trim()
        return clean === target || clean.endsWith(`.${target}`)
    })
}
