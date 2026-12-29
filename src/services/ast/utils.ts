import { toSql } from 'pgsql-ast-parser'

export const extractName = (node: any): string | null => {
    if (!node) return null
    if (typeof node === 'string') return node
    if (typeof node.name === 'string') return node.name
    if (node.name && typeof node.name.name === 'string') return node.name.name
    return null
}

export const extractAlias = (fromItem: any): string | undefined => {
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

export const formatCleanSqlExpr = (expr: any): string => {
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
