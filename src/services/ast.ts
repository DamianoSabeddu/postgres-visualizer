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

export type AggregateFnName = 'COUNT' | 'SUM' | 'AVG' | 'MIN' | 'MAX'

export interface GroupByAggregateInfo {
    fn: AggregateFnName
    arg: string
    alias?: string
    distinct?: boolean
}

export interface GroupByPipelineSql {
    fromJoinSql: string
    whereSql: string | null
    havingSql: string | null
    groupByExprSqls: string[]
}

export interface GroupByAnalysis {
    fromTable: string | null
    hasJoin: boolean
    joinSummary?: string
    hasWhere: boolean
    whereSummary?: string
    groupByColumns: string[]
    aggregates: GroupByAggregateInfo[]
    hasHaving: boolean
    havingSummary?: string
    hasDistinct: boolean
    hasOrderBy: boolean
    hasLimit: boolean
    hasAggregateInWhere?: boolean
    pipelineSql?: GroupByPipelineSql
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
    groupByAnalysis: GroupByAnalysis | null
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

const AGGREGATE_FUNCTIONS = new Set<AggregateFnName>(['COUNT', 'SUM', 'AVG', 'MIN', 'MAX'])

const formatCleanSqlExpr = (expr: any): string => {
    if (!expr) return ''
    if (expr.type === 'ref') {
        const tbl = extractName(expr.table)
        const name = typeof expr.name === 'string' ? expr.name : ''
        return tbl ? `${tbl}.${name}` : name
    }
    try {
        let sql = toSql.expr(expr).trim()
        // Rimuove doppi apici ridondanti attorno a identificatori semplici
        sql = sql.replace(/"([a-z_][a-z0-9_]*)"/g, '$1')
        // Rimuove una coppia di parentesi esterne ridondanti se bilanciate
        while (sql.startsWith('(') && sql.endsWith(')')) {
            let depth = 0
            let wrapsAll = true
            for (let i = 0; i < sql.length; i++) {
                const ch = sql[i]
                if (ch === '(') depth++
                else if (ch === ')') depth--
                if (depth === 0 && i < sql.length - 1) {
                    wrapsAll = false
                    break
                }
            }
            if (wrapsAll) {
                sql = sql.slice(1, -1).trim()
            } else {
                break
            }
        }
        return sql
    } catch {
        return ''
    }
}

const collectAggregatesFromExpr = (
    expr: any,
    out: GroupByAggregateInfo[],
    directAlias?: string
): void => {
    if (!expr || typeof expr !== 'object') return
    if (
        expr.type === 'select' ||
        expr.type === 'union' ||
        expr.type === 'union all' ||
        expr.type === 'with'
    ) {
        return
    }

    if (expr.type === 'call') {
        const rawFn = extractName(expr.function)?.toUpperCase()
        if (rawFn && AGGREGATE_FUNCTIONS.has(rawFn as AggregateFnName) && !expr.over) {
            const fn = rawFn as AggregateFnName
            const args: any[] = Array.isArray(expr.args) ? expr.args : []
            let arg = '*'
            if (
                args.length === 0 ||
                (args.length === 1 && args[0]?.type === 'ref' && args[0]?.name === '*')
            ) {
                arg = '*'
            } else {
                arg = args.map((a) => formatCleanSqlExpr(a)).filter(Boolean).join(', ') || '*'
            }
            const distinct = expr.distinct === 'distinct'
            out.push({
                fn,
                arg,
                ...(directAlias ? { alias: directAlias } : {}),
                ...(distinct ? { distinct: true } : {}),
            })
            return
        }
        if (Array.isArray(expr.args)) {
            for (const a of expr.args) {
                collectAggregatesFromExpr(a, out)
            }
        }
        if (expr.filter) collectAggregatesFromExpr(expr.filter, out)
        return
    }

    if (expr.type === 'binary') {
        collectAggregatesFromExpr(expr.left, out)
        collectAggregatesFromExpr(expr.right, out)
        return
    }
    if (expr.type === 'unary' || expr.type === 'cast' || expr.type === 'member') {
        collectAggregatesFromExpr(expr.operand, out)
        return
    }
    if (expr.type === 'ternary') {
        collectAggregatesFromExpr(expr.value, out)
        collectAggregatesFromExpr(expr.lo, out)
        collectAggregatesFromExpr(expr.hi, out)
        return
    }
    if (expr.type === 'case') {
        collectAggregatesFromExpr(expr.value, out)
        if (Array.isArray(expr.whens)) {
            for (const w of expr.whens) {
                collectAggregatesFromExpr(w.when, out)
                collectAggregatesFromExpr(w.value, out)
            }
        }
        collectAggregatesFromExpr(expr.else, out)
        return
    }
    if (expr.type === 'list' || expr.type === 'array') {
        if (Array.isArray(expr.expressions)) {
            for (const e of expr.expressions) {
                collectAggregatesFromExpr(e, out)
            }
        }
    }
}

const buildFromJoinSql = (fromList: any[] | null | undefined): string => {
    if (!Array.isArray(fromList) || fromList.length === 0) return ''
    try {
        const syntheticSelect = {
            type: 'select',
            columns: [{ expr: { type: 'ref', name: '*' } }],
            from: fromList,
        }
        const rendered = toSql.statement(syntheticSelect as any).replace(/;\s*$/, '').trim()
        const fromIndex = rendered.toUpperCase().indexOf('FROM ')
        return fromIndex >= 0 ? rendered.slice(fromIndex).trim() : ''
    } catch {
        return ''
    }
}

const extractGroupByAnalysis = (
    stmt: any,
    tables: string[],
    whereSql: string | null,
    joinAnalysis: JoinAnalysis | null
): GroupByAnalysis | null => {
    const groupByExprs: any[] = Array.isArray(stmt.groupBy) ? stmt.groupBy : []
    const groupByColumns = groupByExprs
        .map((expr) => formatCleanSqlExpr(expr))
        .filter((col): col is string => Boolean(col))
    const groupByExprSqls = groupByExprs
        .map((expr) => {
            try {
                return toSql.expr(expr)
            } catch {
                return ''
            }
        })
        .filter((sql): sql is string => Boolean(sql))

    const aggregates: GroupByAggregateInfo[] = []
    if (Array.isArray(stmt.columns)) {
        for (const col of stmt.columns) {
            const alias = typeof col.alias?.name === 'string' ? col.alias.name : undefined
            collectAggregatesFromExpr(col.expr, aggregates, alias)
        }
    }

    const havingAggs: GroupByAggregateInfo[] = []
    if (stmt.having) {
        collectAggregatesFromExpr(stmt.having, havingAggs)
        for (const hAgg of havingAggs) {
            const dup = aggregates.some(
                (a) =>
                    a.fn === hAgg.fn &&
                    Boolean(a.distinct) === Boolean(hAgg.distinct) &&
                    a.arg.toLowerCase() === hAgg.arg.toLowerCase()
            )
            if (!dup) {
                aggregates.push(hAgg)
            }
        }
    }

    const whereAggs: GroupByAggregateInfo[] = []
    if (stmt.where) {
        collectAggregatesFromExpr(stmt.where, whereAggs)
    }
    const hasAggregateInWhere = whereAggs.length > 0

    const hasHaving = Boolean(stmt.having)
    const isGroupOrAggregateQuery =
        groupByColumns.length > 0 || hasHaving || aggregates.length > 0 || hasAggregateInWhere

    if (!isGroupOrAggregateQuery) return null

    let havingSql: string | null = null
    if (stmt.having) {
        try {
            havingSql = toSql.expr(stmt.having)
        } catch {
            havingSql = null
        }
    }

    const fromTable = tables[0] ?? null
    const hasJoin = Boolean(joinAnalysis && joinAnalysis.joins.length > 0)
    const joinSummary = joinAnalysis
        ? [joinAnalysis.baseTable.name, ...joinAnalysis.joins.map((j) => j.table)].join(' ⋈ ')
        : undefined
    const hasWhere = Boolean(stmt.where)
    const whereSummary = stmt.where ? formatCleanSqlExpr(stmt.where) || whereSql || undefined : undefined
    const havingSummary = stmt.having ? formatCleanSqlExpr(stmt.having) || havingSql || undefined : undefined
    const hasDistinct = Boolean(stmt.distinct && stmt.distinct !== 'all')
    const hasOrderBy = Array.isArray(stmt.orderBy) && stmt.orderBy.length > 0
    const hasLimit = Boolean(
        stmt.limit && (stmt.limit.limit !== undefined && stmt.limit.limit !== null || (stmt.limit.offset !== undefined && stmt.limit.offset !== null))
    )

    const fromJoinSql = buildFromJoinSql(stmt.from)
    const pipelineSql: GroupByPipelineSql | undefined = fromJoinSql
        ? {
              fromJoinSql,
              whereSql,
              havingSql,
              groupByExprSqls,
          }
        : undefined

    return {
        fromTable,
        hasJoin,
        ...(joinSummary ? { joinSummary } : {}),
        hasWhere,
        ...(whereSummary ? { whereSummary } : {}),
        groupByColumns,
        aggregates,
        hasHaving,
        ...(havingSummary ? { havingSummary } : {}),
        hasDistinct,
        hasOrderBy,
        hasLimit,
        ...(hasAggregateInWhere ? { hasAggregateInWhere: true } : {}),
        ...(pipelineSql ? { pipelineSql } : {}),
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
        let groupByAnalysis: GroupByAnalysis | null = null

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

            groupByAnalysis = extractGroupByAnalysis(firstStatement, tables, whereSql, joinAnalysis)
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
                groupByAnalysis,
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