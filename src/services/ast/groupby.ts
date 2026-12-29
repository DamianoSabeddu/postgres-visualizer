import { toSql } from 'pgsql-ast-parser'
import type {
    AggregateFnName,
    GroupByAggregateInfo,
    GroupByAnalysis,
    GroupByPipelineSql,
    JoinAnalysis,
} from './types'
import { extractName, formatCleanSqlExpr } from './utils'

const AGGREGATE_FUNCTIONS = new Set<AggregateFnName>(['COUNT', 'SUM', 'AVG', 'MIN', 'MAX'])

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

export const extractGroupByAnalysis = (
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
        stmt.limit &&
            ((stmt.limit.limit !== undefined && stmt.limit.limit !== null) ||
                (stmt.limit.offset !== undefined && stmt.limit.offset !== null))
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
