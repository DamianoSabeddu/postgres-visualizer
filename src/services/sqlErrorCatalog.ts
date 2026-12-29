export type ViolatedConstraintType = 'UNIQUE' | 'NOT NULL' | 'CHECK' | 'FOREIGN KEY' | null

export interface SqlErrorParams {
    column?: string | null
    table?: string | null
    constraint?: string | null
    stageTitle?: string | null
    code?: string | null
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
    headlineTemplate: string
    explanationTemplate: string | null
    tipTemplate: string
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
}

export const SQL_ERROR_CATALOG: Record<SqlErrorMessageKey, SqlErrorCatalogEntry> = {
    'sqlError.23505.unique': {
        key: 'sqlError.23505.unique',
        sqlState: '23505',
        headlineTemplate: 'Valore duplicato su vincolo UNIQUE / PRIMARY KEY',
        explanationTemplate: null,
        tipTemplate:
            'Il valore inserito esiste già in una colonna protetta da PRIMARY KEY o UNIQUE. Usa un valore diverso oppure gestisci il duplicato con ON CONFLICT.',
    },
    'sqlError.23502.notNull': {
        key: 'sqlError.23502.notNull',
        sqlState: '23502',
        headlineTemplate: 'Valore NULL non consentito su colonna NOT NULL',
        explanationTemplate: null,
        tipTemplate:
            'Questa colonna è obbligatoria (NOT NULL): assegna un valore esplicito o verifica che la colonna abbia un valore DEFAULT.',
    },
    'sqlError.23514.check': {
        key: 'sqlError.23514.check',
        sqlState: '23514',
        headlineTemplate: 'Condizione di controllo CHECK violata',
        explanationTemplate: null,
        tipTemplate:
            'Il valore inserito non rispetta la regola logica definita nel vincolo CHECK della tabella.',
    },
    'sqlError.23503.restrictWithChild': {
        key: 'sqlError.23503.restrictWithChild',
        sqlState: '23503',
        headlineTemplate: 'Integrità Referenziale: eliminazione bloccata',
        explanationTemplate:
            'Operazione bloccata dalla Chiave Esterna (ON DELETE RESTRICT / NO ACTION): la riga è ancora collegata ad almeno una riga nella tabella "{table}". Elimina o scollega prima i dati dipendenti.',
        tipTemplate:
            'Operazione bloccata dalla Chiave Esterna (ON DELETE RESTRICT / NO ACTION): la riga è ancora collegata ad almeno una riga nella tabella "{table}". Elimina o scollega prima i dati dipendenti.',
    },
    'sqlError.23503.restrictGeneric': {
        key: 'sqlError.23503.restrictGeneric',
        sqlState: '23503',
        headlineTemplate: 'Integrità Referenziale: eliminazione bloccata',
        explanationTemplate:
            'Operazione bloccata dalla Chiave Esterna (ON DELETE RESTRICT / NO ACTION): la riga è ancora collegata ad almeno una riga in una tabella figlia. Elimina o scollega prima i dati dipendenti.',
        tipTemplate:
            'Operazione bloccata dalla Chiave Esterna (ON DELETE RESTRICT / NO ACTION): la riga è ancora collegata ad almeno una riga in una tabella figlia. Elimina o scollega prima i dati dipendenti.',
    },
    'sqlError.23503.missingParentWithTable': {
        key: 'sqlError.23503.missingParentWithTable',
        sqlState: '23503',
        headlineTemplate: 'Integrità Referenziale: riferimento padre inesistente',
        explanationTemplate:
            'Operazione bloccata dalla Chiave Esterna (Integrità Referenziale): il valore inserito nella colonna di collegamento non esiste nella tabella padre "{table}". Inserisci prima la riga nella tabella padre (ordine Top-Down) oppure usa un id già esistente.',
        tipTemplate:
            'Operazione bloccata dalla Chiave Esterna (Integrità Referenziale): il valore inserito nella colonna di collegamento non esiste nella tabella padre "{table}". Inserisci prima la riga nella tabella padre (ordine Top-Down) oppure usa un id già esistente.',
    },
    'sqlError.23503.missingParentGeneric': {
        key: 'sqlError.23503.missingParentGeneric',
        sqlState: '23503',
        headlineTemplate: 'Integrità Referenziale: riferimento padre inesistente',
        explanationTemplate:
            'Operazione bloccata dalla Chiave Esterna (Integrità Referenziale): il valore inserito nella colonna di collegamento non esiste nella tabella padre. Inserisci prima la riga padre (ordine Top-Down) oppure usa un id esistente.',
        tipTemplate:
            'Operazione bloccata dalla Chiave Esterna (Integrità Referenziale): il valore inserito nella colonna di collegamento non esiste nella tabella padre. Inserisci prima la riga padre (ordine Top-Down) oppure usa un id esistente.',
    },
    'sqlError.42803.aggregateInWhere': {
        key: 'sqlError.42803.aggregateInWhere',
        sqlState: '42803',
        headlineTemplate:
            'Blocco allo Step 3 (WHERE): funzione di aggregazione usata prima dei bucket',
        explanationTemplate:
            'Errore di ordine di esecuzione (SQLSTATE 42803): non puoi usare una funzione di aggregazione (come COUNT, SUM o AVG) dentro WHERE, perché WHERE viene eseguita allo Step 3 sulle singole righe, prima che GROUP BY crei i bucket. Sposta questa condizione nella clausola HAVING (Step 6).',
        tipTemplate:
            'WHERE filtra una riga alla volta allo Step 3, quando i bucket non esistono ancora. Sposta la condizione con COUNT, SUM o AVG nella clausola HAVING (Step 6).',
    },
    'sqlError.42803.aggregateInGroupBy': {
        key: 'sqlError.42803.aggregateInGroupBy',
        sqlState: '42803',
        headlineTemplate:
            'Blocco allo Step 4 (GROUP BY): non puoi raggruppare per una funzione di aggregazione',
        explanationTemplate:
            'Errore di raggruppamento (SQLSTATE 42803): verifica che tutte le colonne non aggregate della SELECT compaiano nel GROUP BY e che i filtri sulle aggregazioni siano scritti in HAVING (Step 6) e non in WHERE (Step 3).',
        tipTemplate:
            'GROUP BY accetta solo colonne o espressioni di singola riga per formare i bucket; i calcoli come COUNT o SUM vengono valutati dopo (Step 5).',
    },
    'sqlError.42803.columnNotInGroupBy': {
        key: 'sqlError.42803.columnNotInGroupBy',
        sqlState: '42803',
        headlineTemplate:
            'Blocco allo Step 4 (GROUP BY): colonna non aggregata mancante nel GROUP BY',
        explanationTemplate:
            'Errore di raggruppamento (SQLSTATE 42803): la colonna "{column}" compare nella SELECT ma manca nel GROUP BY e non è dentro una funzione di aggregazione. Ogni colonna non aggregata deve definire i bucket nel GROUP BY, altrimenti PostgreSQL non sa quale valore mostrare per il gruppo.',
        tipTemplate:
            'Ogni colonna elencata nella SELECT fuori da COUNT, SUM, AVG, MIN o MAX deve comparire anche nel GROUP BY per definire i bucket.',
    },
    'sqlError.42803.columnNotInGroupByGeneric': {
        key: 'sqlError.42803.columnNotInGroupByGeneric',
        sqlState: '42803',
        headlineTemplate:
            'Blocco allo Step 4 (GROUP BY): colonna non aggregata mancante nel GROUP BY',
        explanationTemplate:
            'Errore di raggruppamento (SQLSTATE 42803): una colonna presente nella SELECT non è elencata nel GROUP BY né avvolta in una funzione di aggregazione (come COUNT, SUM o AVG). Ogni colonna non aggregata deve definire i bucket del GROUP BY.',
        tipTemplate:
            'Ogni colonna elencata nella SELECT fuori da COUNT, SUM, AVG, MIN o MAX deve comparire anche nel GROUP BY per definire i bucket.',
    },
    'sqlError.42803.generic': {
        key: 'sqlError.42803.generic',
        sqlState: '42803',
        headlineTemplate:
            'Blocco allo Step 4 (GROUP BY): colonna non aggregata mancante nel GROUP BY',
        explanationTemplate:
            'Errore di raggruppamento (SQLSTATE 42803): verifica che tutte le colonne non aggregate della SELECT compaiano nel GROUP BY e che i filtri sulle aggregazioni siano scritti in HAVING (Step 6) e non in WHERE (Step 3).',
        tipTemplate:
            'Ogni colonna elencata nella SELECT fuori da COUNT, SUM, AVG, MIN o MAX deve comparire anche nel GROUP BY per definire i bucket.',
    },
    'sqlError.42703.undefinedColumn': {
        key: 'sqlError.42703.undefinedColumn',
        sqlState: '42703',
        headlineTemplate: 'Colonna inesistente ({stageTitle})',
        explanationTemplate: null,
        tipTemplate:
            'Verifica il nome esatto della colonna o il prefisso tabella (es. v.importo, a.nome) nello schema attivo.',
    },
    'sqlError.42703.undefinedColumnWhere': {
        key: 'sqlError.42703.undefinedColumnWhere',
        sqlState: '42703',
        headlineTemplate: 'Colonna inesistente ({stageTitle})',
        explanationTemplate: null,
        tipTemplate:
            'Controlla il nome della colonna usata nella clausola WHERE (oppure ricorda che gli alias definiti nella SELECT non esistono ancora allo Step 3).',
    },
    'sqlError.42703.undefinedColumnHaving': {
        key: 'sqlError.42703.undefinedColumnHaving',
        sqlState: '42703',
        headlineTemplate: 'Colonna inesistente ({stageTitle})',
        explanationTemplate: null,
        tipTemplate:
            "In HAVING usa direttamente l'espressione aggregata (es. COUNT(*) o SUM(importo)), perché gli alias della SELECT nascono solo allo Step 7.",
    },
    'sqlError.42P01.undefinedTable': {
        key: 'sqlError.42P01.undefinedTable',
        sqlState: '42P01',
        headlineTemplate: 'Tabella non trovata ({stageTitle})',
        explanationTemplate: null,
        tipTemplate:
            'Verifica il nome della tabella in FROM o JOIN (puoi controllare le tabelle presenti nel tab Schema & Vincoli).',
    },
    'sqlError.42601.syntax': {
        key: 'sqlError.42601.syntax',
        sqlState: '42601',
        headlineTemplate: 'Errore di sintassi SQL: la query non può essere avviata',
        explanationTemplate: null,
        tipTemplate:
            'PostgreSQL si ferma prima della pipeline se trova virgole mancanti, apici non chiusi o clausole fuori ordine (es. WHERE deve stare prima di GROUP BY, HAVING prima di ORDER BY).',
    },
    'sqlError.typeMismatch.aggregate': {
        key: 'sqlError.typeMismatch.aggregate',
        sqlState: '42883',
        headlineTemplate: 'Tipo o funzione non compatibile ({stageTitle})',
        explanationTemplate: null,
        tipTemplate:
            'Le funzioni SUM e AVG richiedono una colonna numerica (come importo), non una colonna di testo.',
    },
    'sqlError.typeMismatch.value': {
        key: 'sqlError.typeMismatch.value',
        sqlState: '22P02',
        headlineTemplate: 'Tipo o funzione non compatibile ({stageTitle})',
        explanationTemplate: null,
        tipTemplate:
            'Controlla che i valori confrontati nella condizione abbiano lo stesso tipo della colonna (testo tra apici singoli, numeri senza apici).',
    },
    'sqlError.generic.execution': {
        key: 'sqlError.generic.execution',
        sqlState: null,
        headlineTemplate: 'Esecuzione interrotta da PostgreSQL',
        explanationTemplate: null,
        tipTemplate: "Correggi l'errore segnalato qui sotto ed esegui di nuovo la query.",
    },
    'sqlError.generic.parse': {
        key: 'sqlError.generic.parse',
        sqlState: null,
        headlineTemplate: 'Errore di parsing SQL.',
        explanationTemplate: null,
        tipTemplate: "Correggi l'errore segnalato qui sotto ed esegui di nuovo la query.",
    },
}

const interpolateTemplate = (template: string, params?: SqlErrorParams): string => {
    if (!params) return template
    return template.replace(/\{(\w+)\}/g, (match, token: keyof SqlErrorParams) => {
        const value = params[token]
        return value !== undefined && value !== null ? String(value) : match
    })
}

export const resolveSqlErrorHeadline = (
    key: SqlErrorMessageKey,
    params?: SqlErrorParams
): string => {
    if (key === 'sqlError.42703.undefinedColumn' || key === 'sqlError.42703.undefinedColumnWhere' || key === 'sqlError.42703.undefinedColumnHaving') {
        if (params?.column && params?.stageTitle) {
            return `Colonna "${params.column}" inesistente (${params.stageTitle})`
        }
    }
    if (key === 'sqlError.42P01.undefinedTable' && params?.table && params?.stageTitle) {
        return `Tabella "${params.table}" inesistente (${params.stageTitle})`
    }
    return interpolateTemplate(SQL_ERROR_CATALOG[key].headlineTemplate, params)
}

export const resolveSqlErrorTip = (
    key: SqlErrorMessageKey,
    params?: SqlErrorParams
): string => interpolateTemplate(SQL_ERROR_CATALOG[key].tipTemplate, params)

export const resolveSqlErrorExplanation = (
    key: SqlErrorMessageKey,
    params?: SqlErrorParams
): string | null => {
    const tpl = SQL_ERROR_CATALOG[key].explanationTemplate
    return tpl ? interpolateTemplate(tpl, params) : null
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
    const message = err?.message || 'Errore durante l’esecuzione della query.'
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

export const createParseErrorInfo = (message: string | null): DbErrorInfo => ({
    message: message || SQL_ERROR_CATALOG['sqlError.generic.parse'].headlineTemplate,
    code: null,
    detail: null,
    constraint: null,
    column: null,
    violatedConstraintType: null,
    friendlyExplanation: null,
    errorKey: 'sqlError.generic.parse',
    params: {},
})
