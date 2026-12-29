import { tGlobal } from '../i18n'
import type { AstErrorKind } from './ast/types'

export type ViolatedConstraintType = 'UNIQUE' | 'NOT NULL' | 'CHECK' | 'FOREIGN KEY' | null

export interface SqlErrorParams {
    column?: string | null
    table?: string | null
    constraint?: string | null
    stageTitle?: string | null
    code?: string | null
    rawMessage?: string | null
}

export type SqlErrorMessageKey =
    | 'sqlError.23505.unique'
    | 'sqlError.23502.notNull'
    | 'sqlError.23514.check'
    | 'sqlError.23503.restrictWithChild'
    | 'sqlError.23503.restrictGeneric'
    | 'sqlError.23503.missingParentWithTable'
    | 'sqlError.23503.missingParentGeneric'
    | 'sqlError.42803.aggregateInWhere'
    | 'sqlError.42803.aggregateInGroupBy'
    | 'sqlError.42803.columnNotInGroupBy'
    | 'sqlError.42803.columnNotInGroupByGeneric'
    | 'sqlError.42803.generic'
    | 'sqlError.42703.undefinedColumn'
    | 'sqlError.42703.undefinedColumnWhere'
    | 'sqlError.42703.undefinedColumnHaving'
    | 'sqlError.42P01.undefinedTable'
    | 'sqlError.42601.syntax'
    | 'sqlError.typeMismatch.aggregate'
    | 'sqlError.typeMismatch.value'
    | 'sqlError.generic.execution'
    | 'sqlError.generic.parse'

export interface SqlErrorCatalogEntry {
    key: SqlErrorMessageKey
    sqlState: string | null
    i18nKey: string
    hasExplanation: boolean
    namedHeadlineParam?: 'column' | 'table'
}

export interface DbErrorInfo {
    message: string
    code: string | null
    detail: string | null
    constraint: string | null
    column: string | null
    violatedConstraintType: ViolatedConstraintType
    friendlyExplanation: string | null
    errorKey?: SqlErrorMessageKey
    params?: SqlErrorParams
    astErrorKind?: AstErrorKind
}

export const SQL_ERROR_CATALOG: Record<SqlErrorMessageKey, SqlErrorCatalogEntry> = {
    'sqlError.23505.unique': {
        key: 'sqlError.23505.unique',
        sqlState: '23505',
        i18nKey: 'sqlErrors.entries.unique23505',
        hasExplanation: false,
    },
    'sqlError.23502.notNull': {
        key: 'sqlError.23502.notNull',
        sqlState: '23502',
        i18nKey: 'sqlErrors.entries.notNull23502',
        hasExplanation: false,
    },
    'sqlError.23514.check': {
        key: 'sqlError.23514.check',
        sqlState: '23514',
        i18nKey: 'sqlErrors.entries.check23514',
        hasExplanation: false,
    },
    'sqlError.23503.restrictWithChild': {
        key: 'sqlError.23503.restrictWithChild',
        sqlState: '23503',
        i18nKey: 'sqlErrors.entries.fkRestrictWithChild',
        hasExplanation: true,
    },
    'sqlError.23503.restrictGeneric': {
        key: 'sqlError.23503.restrictGeneric',
        sqlState: '23503',
        i18nKey: 'sqlErrors.entries.fkRestrictGeneric',
        hasExplanation: true,
    },
    'sqlError.23503.missingParentWithTable': {
        key: 'sqlError.23503.missingParentWithTable',
        sqlState: '23503',
        i18nKey: 'sqlErrors.entries.fkMissingParentWithTable',
        hasExplanation: true,
    },
    'sqlError.23503.missingParentGeneric': {
        key: 'sqlError.23503.missingParentGeneric',
        sqlState: '23503',
        i18nKey: 'sqlErrors.entries.fkMissingParentGeneric',
        hasExplanation: true,
    },
    'sqlError.42803.aggregateInWhere': {
        key: 'sqlError.42803.aggregateInWhere',
        sqlState: '42803',
        i18nKey: 'sqlErrors.entries.groupByAggInWhere',
        hasExplanation: true,
    },
    'sqlError.42803.aggregateInGroupBy': {
        key: 'sqlError.42803.aggregateInGroupBy',
        sqlState: '42803',
        i18nKey: 'sqlErrors.entries.groupByAggInGroupBy',
        hasExplanation: true,
    },
    'sqlError.42803.columnNotInGroupBy': {
        key: 'sqlError.42803.columnNotInGroupBy',
        sqlState: '42803',
        i18nKey: 'sqlErrors.entries.groupByMissingCol',
        hasExplanation: true,
    },
    'sqlError.42803.columnNotInGroupByGeneric': {
        key: 'sqlError.42803.columnNotInGroupByGeneric',
        sqlState: '42803',
        i18nKey: 'sqlErrors.entries.groupByMissingColGeneric',
        hasExplanation: true,
    },
    'sqlError.42803.generic': {
        key: 'sqlError.42803.generic',
        sqlState: '42803',
        i18nKey: 'sqlErrors.entries.groupByGeneric',
        hasExplanation: true,
    },
    'sqlError.42703.undefinedColumn': {
        key: 'sqlError.42703.undefinedColumn',
        sqlState: '42703',
        i18nKey: 'sqlErrors.entries.undefinedColumn',
        hasExplanation: false,
        namedHeadlineParam: 'column',
    },
    'sqlError.42703.undefinedColumnWhere': {
        key: 'sqlError.42703.undefinedColumnWhere',
        sqlState: '42703',
        i18nKey: 'sqlErrors.entries.undefinedColumnWhere',
        hasExplanation: false,
        namedHeadlineParam: 'column',
    },
    'sqlError.42703.undefinedColumnHaving': {
        key: 'sqlError.42703.undefinedColumnHaving',
        sqlState: '42703',
        i18nKey: 'sqlErrors.entries.undefinedColumnHaving',
        hasExplanation: false,
        namedHeadlineParam: 'column',
    },
    'sqlError.42P01.undefinedTable': {
        key: 'sqlError.42P01.undefinedTable',
        sqlState: '42P01',
        i18nKey: 'sqlErrors.entries.undefinedTable',
        hasExplanation: false,
        namedHeadlineParam: 'table',
    },
    'sqlError.42601.syntax': {
        key: 'sqlError.42601.syntax',
        sqlState: '42601',
        i18nKey: 'sqlErrors.entries.syntax42601',
        hasExplanation: false,
    },
    'sqlError.typeMismatch.aggregate': {
        key: 'sqlError.typeMismatch.aggregate',
        sqlState: '42883',
        i18nKey: 'sqlErrors.entries.typeMismatchAggregate',
        hasExplanation: false,
    },
    'sqlError.typeMismatch.value': {
        key: 'sqlError.typeMismatch.value',
        sqlState: '22P02',
        i18nKey: 'sqlErrors.entries.typeMismatchValue',
        hasExplanation: false,
    },
    'sqlError.generic.execution': {
        key: 'sqlError.generic.execution',
        sqlState: null,
        i18nKey: 'sqlErrors.entries.genericExecution',
        hasExplanation: false,
    },
    'sqlError.generic.parse': {
        key: 'sqlError.generic.parse',
        sqlState: null,
        i18nKey: 'sqlErrors.entries.genericParse',
        hasExplanation: false,
    },
}

const toI18nParams = (params?: SqlErrorParams): Record<string, string> => {
    const out: Record<string, string> = {}
    if (!params) return out
    for (const [k, v] of Object.entries(params)) {
        if (v !== undefined && v !== null) {
            out[k] = String(v)
        }
    }
    return out
}

export const resolveSqlErrorHeadline = (
    key: SqlErrorMessageKey,
    params?: SqlErrorParams
): string => {
    const entry = SQL_ERROR_CATALOG[key]
    const i18nParams = toI18nParams(params)
    if (
        entry.namedHeadlineParam &&
        params?.[entry.namedHeadlineParam] &&
        params?.stageTitle
    ) {
        return tGlobal(`${entry.i18nKey}.headlineNamed`, i18nParams)
    }
    return tGlobal(`${entry.i18nKey}.headline`, i18nParams)
}

export const resolveSqlErrorTip = (
    key: SqlErrorMessageKey,
    params?: SqlErrorParams
): string => {
    const entry = SQL_ERROR_CATALOG[key]
    return tGlobal(`${entry.i18nKey}.tip`, toI18nParams(params))
}

export const resolveSqlErrorExplanation = (
    key: SqlErrorMessageKey,
    params?: SqlErrorParams
): string | null => {
    const entry = SQL_ERROR_CATALOG[key]
    if (!entry.hasExplanation) return null
    return tGlobal(`${entry.i18nKey}.explanation`, toI18nParams(params))
}

export const mapPostgresErrorType = (code: string | null): ViolatedConstraintType => {
    switch (code) {
        case '23505':
            return 'UNIQUE'
        case '23502':
            return 'NOT NULL'
        case '23514':
            return 'CHECK'
        case '23503':
        case '23001':
            return 'FOREIGN KEY'
        default:
            return null
    }
}

export const extractConstraintName = (err: any): string | null => {
    if (typeof err?.constraint === 'string' && err.constraint.trim()) {
        return err.constraint.trim()
    }
    const text = `${err?.message || ''} ${err?.detail || ''}`
    const match = text.match(/constraint\s+"([^"]+)"/i)
    return match?.[1] ?? null
}

export const extractMissingColumnName = (message: string): string | null => {
    const colMatch =
        message.match(/column\s+(?:"?[\w]+"?\.)?"([^"]+)"\s+does not exist/i) ??
        message.match(/column\s+([a-zA-Z_][\w.]*)\s+does not exist/i)
    return colMatch?.[1] ?? null
}

export const extractMissingTableName = (message: string): string | null => {
    const tblMatch = message.match(/relation\s+"([^"]+)"\s+does not exist/i)
    return tblMatch?.[1] ?? null
}

export const classifySqlError = (
    code: string | null,
    message: string,
    detail: string | null
): { key: SqlErrorMessageKey; params: SqlErrorParams } => {
    if (code === '42803') {
        if (/aggregate functions are not allowed in where/i.test(message)) {
            return { key: 'sqlError.42803.aggregateInWhere', params: {} }
        }
        if (/aggregate functions are not allowed in group by/i.test(message)) {
            return { key: 'sqlError.42803.aggregateInGroupBy', params: {} }
        }
        if (/must appear in the group by clause/i.test(message)) {
            const colMatch = message.match(/column\s+"([^"]+)"/i)
            const colLabel = colMatch?.[1]
            return colLabel
                ? { key: 'sqlError.42803.columnNotInGroupBy', params: { column: colLabel } }
                : { key: 'sqlError.42803.columnNotInGroupByGeneric', params: {} }
        }
        return { key: 'sqlError.42803.generic', params: {} }
    }

    if (code === '23503' || code === '23001') {
        const combined = `${message} ${detail || ''}`
        if (
            code === '23001' ||
            /referenced from table/i.test(combined) ||
            /update or delete on table/i.test(message)
        ) {
            const childMatch =
                detail?.match(/referenced from table\s+"([^"]+)"/i) ??
                message.match(/on table\s+"([^"]+)"\s*$/i)
            const childTable = childMatch?.[1]
            return childTable
                ? { key: 'sqlError.23503.restrictWithChild', params: { table: childTable } }
                : { key: 'sqlError.23503.restrictGeneric', params: {} }
        }

        const parentMatch = detail?.match(/is not present in table\s+"([^"]+)"/i)
        const parentTable = parentMatch?.[1]
        return parentTable
            ? { key: 'sqlError.23503.missingParentWithTable', params: { table: parentTable } }
            : { key: 'sqlError.23503.missingParentGeneric', params: {} }
    }

    if (code === '23505') return { key: 'sqlError.23505.unique', params: {} }
    if (code === '23502') return { key: 'sqlError.23502.notNull', params: {} }
    if (code === '23514') return { key: 'sqlError.23514.check', params: {} }
    if (code === '42703') {
        return {
            key: 'sqlError.42703.undefinedColumn',
            params: { column: extractMissingColumnName(message) },
        }
    }
    if (code === '42P01') {
        return {
            key: 'sqlError.42P01.undefinedTable',
            params: { table: extractMissingTableName(message) },
        }
    }
    if (code === '42601') return { key: 'sqlError.42601.syntax', params: {} }
    if (code === '42883' || code === '22P02' || code === '42804') {
        return {
            key: /\b(sum|avg|min|max|count)\s*\(/i.test(message)
                ? 'sqlError.typeMismatch.aggregate'
                : 'sqlError.typeMismatch.value',
            params: { code },
        }
    }

    return { key: 'sqlError.generic.execution', params: { code } }
}

export const buildFriendlyErrorExplanation = (
    code: string | null,
    message: string,
    detail: string | null
): string | null => {
    const { key, params } = classifySqlError(code, message, detail)
    return resolveSqlErrorExplanation(key, params)
}

export const parseDbError = (err: any): DbErrorInfo => {
    const code = typeof err?.code === 'string' ? err.code : null
    const message = err?.message || tGlobal('sqlErrors.genericFallbackMessage')
    const detail = typeof err?.detail === 'string' ? err.detail : null
    const constraint = extractConstraintName(err)
    const column = typeof err?.column === 'string' ? err.column : null
    const { key, params } = classifySqlError(code, message, detail)

    return {
        message,
        code,
        detail,
        constraint,
        column,
        violatedConstraintType: mapPostgresErrorType(code),
        friendlyExplanation: resolveSqlErrorExplanation(key, params),
        errorKey: key,
        params: {
            ...params,
            ...(constraint ? { constraint } : {}),
            ...(column && !params.column ? { column } : {}),
        },
    }
}

export const createParseErrorInfo = (
    message: string | null,
    astErrorKind?: AstErrorKind,
    rawErrorMessage?: string
): DbErrorInfo => ({
    message: message || resolveSqlErrorHeadline('sqlError.generic.parse'),
    code: null,
    detail: null,
    constraint: null,
    column: null,
    violatedConstraintType: null,
    friendlyExplanation: null,
    errorKey: 'sqlError.generic.parse',
    astErrorKind,
    params: rawErrorMessage ? { rawMessage: rawErrorMessage } : {},
})

export const retranslateDbError = (info: DbErrorInfo): DbErrorInfo => {
    if (info.errorKey === 'sqlError.generic.parse' && info.astErrorKind) {
        const message =
            info.astErrorKind === 'syntaxError'
                ? tGlobal('sqlErrors.ast.syntaxError', {
                      message: info.params?.rawMessage ?? '',
                  })
                : tGlobal(`sqlErrors.ast.${info.astErrorKind}`)
        return {
            ...info,
            message,
        }
    }

    if (info.errorKey) {
        return {
            ...info,
            friendlyExplanation: resolveSqlErrorExplanation(info.errorKey, info.params),
        }
    }

    return info
}
