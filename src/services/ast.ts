import { parse, toSql } from 'pgsql-ast-parser'

export type OperationCategory = 'query' | 'ddl' | 'dml' | 'other'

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

        if (statementType === 'select') {
            if (Array.isArray(firstStatement.from)) {
                for (const fromItem of firstStatement.from) {
                    const tableName = extractName(fromItem)
                    if (tableName) tables.push(tableName)
                }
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