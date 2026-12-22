import { parse, toSql } from 'pgsql-ast-parser'

export type OperationCategory = 'query' | 'ddl' | 'dml' | 'other'

export type JoinType = 'CROSS' | 'INNER' | 'LEFT' | 'RIGHT' | 'FULL'

export interface JoinOnCondition {
    leftTable?: string
    leftColumn: string
    rightTable?: string
    rightColumn: string
    raw?: string
}

export interface JoinClauseInfo {
    type: JoinType
    table: string
    alias?: string
    onCondition?: JoinOnCondition
}

export interface JoinAnalysis {
    baseTable: { name: string; alias?: string }
    joins: JoinClauseInfo[]
}

export interface QueryMetadata {
    statementType: string
    operationCategory: OperationCategory
    tables: string[]
    selectedColumns: string[]
    isSelectAll: boolean
    whereSql: string | null
    hasReturning: boolean
    hasOnConflict: boolean
    isMultiStatement: boolean
    joinAnalysis: JoinAnalysis | null
}

export interface AstAnalysisResult {
    meta: QueryMetadata | null
    error: string | null
}

const extractName = (node: any): string | null => {
    if (!node) return null
    if (typeof node === 'string') return node
    if (typeof node.name === 'string') return node.name
    if (node.name && typeof node.name.name === 'string') return node.name.name
    return null
}

const extractAlias = (fromItem: any): string | undefined => {
    if (!fromItem) return undefined
    if (typeof fromItem.name?.alias === 'string' && fromItem.name.alias.trim()) {
        return fromItem.name.alias.trim()
    }
    if (typeof fromItem.alias === 'string' && fromItem.alias.trim()) {
        return fromItem.alias.trim()
    }
    if (typeof fromItem.alias?.name === 'string' && fromItem.alias.name.trim()) {
        return fromItem.alias.name.trim()
    }
    return undefined
}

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

const extractJoinAnalysis = (fromList: any[]): JoinAnalysis | null => {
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

const classifyStatement = (type: string): OperationCategory => {
    if (type === 'select' || type === 'union' || type === 'with') return 'query'
    if (
        type === 'create table' ||
        type === 'alter table' ||
        type === 'drop table' ||
        type === 'create index' ||
        type === 'drop index'
    ) {
        return 'ddl'
    }
    if (type === 'insert' || type === 'update' || type === 'delete' || type === 'truncate table') {
        return 'dml'
    }
    return 'other'
}

export const analyzeSql = (sqlString: string): AstAnalysisResult => {
    const trimmed = sqlString.trim()
    if (!trimmed) {
        return { meta: null, error: 'Inserisci una query SQL prima di eseguire.' }
    }

    try {
        const ast = parse(trimmed)
        if (!ast || ast.length === 0) {
            return { meta: null, error: 'Nessuna istruzione SQL valida trovata.' }
        }

        const firstStatement: any = ast[0]
        const statementType: string = firstStatement.type || 'unknown'
        const operationCategory = classifyStatement(statementType)

        const tables: string[] = []
        const selectedColumns: string[] = []
        let isSelectAll = false
        let whereSql: string | null = null
        let hasReturning = false
        let hasOnConflict = false
        let joinAnalysis: JoinAnalysis | null = null

        if (statementType === 'select') {
            if (Array.isArray(firstStatement.from)) {
                for (const fromItem of firstStatement.from) {
                    const tableName = extractName(fromItem)
                    if (tableName) tables.push(tableName)
                }
                joinAnalysis = extractJoinAnalysis(firstStatement.from)
            }

            if (Array.isArray(firstStatement.columns)) {
                for (const col of firstStatement.columns) {
                    if (col.expr?.type === 'ref' && col.expr.name === '*') {
                        isSelectAll = true
                    } else if (col.alias?.name) {
                        selectedColumns.push(col.alias.name)
                    } else if (col.expr?.type === 'ref' && col.expr.name) {
                        selectedColumns.push(col.expr.name)
                    }
                }
            }

            if (firstStatement.where) {
                whereSql = toSql.expr(firstStatement.where)
            }
        } else if (statementType === 'create table') {
            const tableName = extractName(firstStatement.name)
            if (tableName) tables.push(tableName)
        } else if (statementType === 'alter table') {
            const tableName = extractName(firstStatement.table)
            if (tableName) tables.push(tableName)
        } else if (statementType === 'drop table') {
            if (Array.isArray(firstStatement.names)) {
                for (const item of firstStatement.names) {
                    const tableName = extractName(item)
                    if (tableName) tables.push(tableName)
                }
            }
        } else if (statementType === 'insert') {
            const tableName = extractName(firstStatement.into)
            if (tableName) tables.push(tableName)
            hasReturning = Array.isArray(firstStatement.returning) && firstStatement.returning.length > 0
            hasOnConflict = Boolean(firstStatement.onConflict)
        } else if (statementType === 'update') {
            const tableName = extractName(firstStatement.table)
            if (tableName) tables.push(tableName)
            if (firstStatement.where) {
                whereSql = toSql.expr(firstStatement.where)
            }
            hasReturning = Array.isArray(firstStatement.returning) && firstStatement.returning.length > 0
        } else if (statementType === 'delete') {
            const tableName = extractName(firstStatement.from)
            if (tableName) tables.push(tableName)
            if (firstStatement.where) {
                whereSql = toSql.expr(firstStatement.where)
            }
            hasReturning = Array.isArray(firstStatement.returning) && firstStatement.returning.length > 0
        } else if (statementType === 'truncate table') {
            if (Array.isArray(firstStatement.tables)) {
                for (const item of firstStatement.tables) {
                    const tableName = extractName(item)
                    if (tableName) tables.push(tableName)
                }
            }
        }

        return {
            meta: {
                statementType,
                operationCategory,
                tables,
                selectedColumns,
                isSelectAll,
                whereSql,
                hasReturning,
                hasOnConflict,
                isMultiStatement: ast.length > 1,
                joinAnalysis,
            },
            error: null,
        }
    } catch (err: any) {
        return {
            meta: null,
            error: `Errore di sintassi SQL: ${err.message}`,
        }
    }
}