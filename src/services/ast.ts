import { parse, Statement } from 'pgsql-ast-parser'

// Aggiungiamo 'export type' per chiarire a Vite che è un tipo TypeScript
export interface QueryMetadata {
    isSelectAll: boolean
    selectedColumns: string[]
    tables: string[]
}

export const analyzeSql = (sqlString: string): { ast: Statement[] | null, meta: QueryMetadata | null, error: string | null } => {
    try {
        const ast = parse(sqlString)

        if (ast.length === 0) return { ast: null, meta: null, error: null }

        const firstStatement = ast[0]
        const meta: QueryMetadata = {
            isSelectAll: false,
            selectedColumns: [],
            tables: []
        }

        if (firstStatement.type === 'select') {
            if (firstStatement.columns) {
                for (const col of firstStatement.columns) {
                    if (col.expr.type === 'ref') {
                        meta.selectedColumns.push(col.expr.name)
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
        }

        return { ast, meta, error: null }

    } catch (err: any) {
        return { ast: null, meta: null, error: "Errore di Sintassi: " + err.message }
    }
}