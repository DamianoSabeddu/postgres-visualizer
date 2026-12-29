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

export type AstErrorKind = 'emptyQuery' | 'noValidStatement' | 'syntaxError'

export interface AstAnalysisResult {
    meta: QueryMetadata | null
    error: string | null
    errorKind?: AstErrorKind
    rawErrorMessage?: string
}
