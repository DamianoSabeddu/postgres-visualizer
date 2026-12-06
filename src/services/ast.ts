import { parse, toSql, type Statement } from 'pgsql-ast-parser'

export interface QueryMetadata {
    statementType: string
    isSelectAll: boolean
    selectedColumns: string[]
    tables: string[]
    whereSql: string | null
}

export const analyzeSql = (
    sqlString: string
): { ast: Statement[] | null; meta: QueryMetadata | null; error: string | null } => {
    try {
        const ast = parse(sqlString)
        if (ast.length === 0) return { ast: null, meta: null, error: null }

        const firstStatement = ast[0]
        const meta: QueryMetadata = {
            statementType: firstStatement.type,
            isSelectAll: false,
            selectedColumns: [],
            tables: [],
            whereSql: null,
        }

        if (firstStatement.type === 'select') {
            if (firstStatement.columns && firstStatement.columns.length > 0) {
                for (const col of firstStatement.columns) {
                    if (col.expr.type === 'ref') {
                        if (col.expr.name === '*') {
                            meta.isSelectAll = true
                        } else {
                            meta.selectedColumns.push(col.expr.name)
                        }
                    }
                }
            } else {
                meta.isSelectAll = true
            }

            if (firstStatement.from && firstStatement.from.length > 0) {
                const fromClause = firstStatement.from[0]
                if (fromClause.type === 'table') {
                    meta.tables.push(fromClause.name.name)
                }
            }

            if (firstStatement.where) {
                meta.whereSql = toSql.expr(firstStatement.where)
            }
        }

        return { ast, meta, error: null }
    } catch (err: any) {
        return { ast: null, meta: null, error: 'Errore di Sintassi: ' + err.message }
    }
}