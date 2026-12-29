import { toSql } from 'pgsql-ast-parser'
import type { JoinAnalysis, JoinClauseInfo, JoinOnCondition, JoinType } from './types'
import { extractAlias, extractName } from './utils'

const normalizeJoinType = (rawType: unknown): JoinType => {
    const upper = typeof rawType === 'string' ? rawType.toUpperCase() : ''
    if (upper.includes('CROSS')) return 'CROSS'
    if (upper.includes('LEFT')) return 'LEFT'
    if (upper.includes('RIGHT')) return 'RIGHT'
    if (upper.includes('FULL')) return 'FULL'
    return 'INNER'
}

const findRefEqualityExpr = (expr: any): { left: any; right: any } | null => {
    if (!expr || typeof expr !== 'object') return null
    if (expr.type === 'binary') {
        if (expr.op === '=' && expr.left?.type === 'ref' && expr.right?.type === 'ref') {
            return { left: expr.left, right: expr.right }
        }
        const fromLeft = findRefEqualityExpr(expr.left)
        if (fromLeft) return fromLeft
        const fromRight = findRefEqualityExpr(expr.right)
        if (fromRight) return fromRight
    }
    return null
}

const findRefComparisonExpr = (expr: any): { left: any; right: any } | null => {
    if (!expr || typeof expr !== 'object') return null
    if (expr.type === 'binary') {
        if (expr.left?.type === 'ref' && expr.right?.type === 'ref') {
            return { left: expr.left, right: expr.right }
        }
        const fromLeft = findRefComparisonExpr(expr.left)
        if (fromLeft) return fromLeft
        const fromRight = findRefComparisonExpr(expr.right)
        if (fromRight) return fromRight
    }
    return null
}

const extractJoinOnCondition = (joinNode: any): JoinOnCondition | undefined => {
    if (!joinNode) return undefined

    if (joinNode.on) {
        let raw: string | undefined
        try {
            raw = toSql.expr(joinNode.on)
        } catch {
            raw = undefined
        }
        const pair = findRefEqualityExpr(joinNode.on) ?? findRefComparisonExpr(joinNode.on)
        if (pair) {
            const leftTable = extractName(pair.left.table) ?? undefined
            const rightTable = extractName(pair.right.table) ?? undefined
            const leftColumn = typeof pair.left.name === 'string' ? pair.left.name : ''
            const rightColumn = typeof pair.right.name === 'string' ? pair.right.name : ''
            if (leftColumn && rightColumn) {
                return {
                    leftTable,
                    leftColumn,
                    rightTable,
                    rightColumn,
                    raw,
                }
            }
        }
        if (raw) {
            return {
                leftColumn: '',
                rightColumn: '',
                raw,
            }
        }
    }

    if (Array.isArray(joinNode.using) && joinNode.using.length > 0) {
        const cols = joinNode.using
            .map((item: any) => extractName(item))
            .filter((col: string | null): col is string => Boolean(col))
        const firstCol = cols[0]
        if (firstCol) {
            return {
                leftColumn: firstCol,
                rightColumn: firstCol,
                raw: `USING (${cols.join(', ')})`,
            }
        }
    }

    return undefined
}

export const extractJoinAnalysis = (fromList: any[]): JoinAnalysis | null => {
    if (!Array.isArray(fromList) || fromList.length < 2) return null

    const baseItem = fromList[0]
    const baseName = extractName(baseItem)
    if (!baseName) return null

    const baseAlias = extractAlias(baseItem)
    const joins: JoinClauseInfo[] = []

    for (let i = 1; i < fromList.length; i++) {
        const item = fromList[i]
        const table = extractName(item)
        if (!table) continue

        const alias = extractAlias(item)
        const joinNode = item?.join
        const type: JoinType = joinNode ? normalizeJoinType(joinNode.type) : 'CROSS'
        const onCondition = type === 'CROSS' ? undefined : extractJoinOnCondition(joinNode)

        joins.push({
            type,
            table,
            ...(alias ? { alias } : {}),
            ...(onCondition ? { onCondition } : {}),
        })
    }

    if (joins.length === 0) return null

    return {
        baseTable: {
            name: baseName,
            ...(baseAlias ? { alias: baseAlias } : {}),
        },
        joins,
    }
}
