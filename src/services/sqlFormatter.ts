type TokenType =
    | 'word'
    | 'number'
    | 'string'
    | 'quoted-ident'
    | 'line-comment'
    | 'block-comment'
    | 'operator'
    | 'lparen'
    | 'rparen'
    | 'comma'
    | 'semicolon'
    | 'dot'

interface SqlToken {
    type: TokenType
    value: string
    upper: string
}

const MULTI_CHAR_OPERATORS = [
    '->>',
    '!~*',
    '->',
    '::',
    '@>',
    '<@',
    '||',
    '!=',
    '<>',
    '<=',
    '>=',
    '~*',
    '!~',
]

const SINGLE_CHAR_OPERATORS = new Set([
    '=',
    '<',
    '>',
    '+',
    '-',
    '*',
    '/',
    '%',
    '~',
    '@',
    '#',
    '?',
    '&',
    '|',
    '^',
])

const SQL_KEYWORDS = new Set([
    // Query & Clauses
    'SELECT',
    'DISTINCT',
    'FROM',
    'WHERE',
    'AND',
    'OR',
    'NOT',
    'IN',
    'IS',
    'NULL',
    'BETWEEN',
    'LIKE',
    'ILIKE',
    'SIMILAR',
    'TO',
    'AS',
    'CASE',
    'WHEN',
    'THEN',
    'ELSE',
    'END',
    'CAST',
    'EXISTS',
    'ANY',
    'ALL',
    'SOME',
    'TRUE',
    'FALSE',
    // Joins & Sets
    'JOIN',
    'INNER',
    'LEFT',
    'RIGHT',
    'FULL',
    'OUTER',
    'CROSS',
    'NATURAL',
    'ON',
    'USING',
    'UNION',
    'INTERSECT',
    'EXCEPT',
    // Grouping & Ordering
    'GROUP',
    'BY',
    'HAVING',
    'ORDER',
    'ASC',
    'DESC',
    'NULLS',
    'FIRST',
    'LAST',
    'LIMIT',
    'OFFSET',
    'FETCH',
    'NEXT',
    'ROWS',
    'ONLY',
    // DML
    'INSERT',
    'INTO',
    'VALUES',
    'DEFAULT',
    'UPDATE',
    'SET',
    'DELETE',
    'TRUNCATE',
    'RETURNING',
    'CONFLICT',
    'DO',
    'NOTHING',
    'EXCLUDED',
    'WITH',
    'RECURSIVE',
    // DDL & Constraints
    'CREATE',
    'ALTER',
    'DROP',
    'TABLE',
    'INDEX',
    'UNIQUE',
    'PRIMARY',
    'KEY',
    'FOREIGN',
    'REFERENCES',
    'CHECK',
    'CONSTRAINT',
    'COLUMN',
    'ADD',
    'TYPE',
    'RENAME',
    'IF',
    'CASCADE',
    'RESTRICT',
    'NO',
    'ACTION',
    'GENERATED',
    'ALWAYS',
    'IDENTITY',
    // Data Types
    'SERIAL',
    'BIGSERIAL',
    'SMALLSERIAL',
    'INT',
    'INTEGER',
    'BIGINT',
    'SMALLINT',
    'NUMERIC',
    'DECIMAL',
    'REAL',
    'DOUBLE',
    'PRECISION',
    'VARCHAR',
    'CHAR',
    'CHARACTER',
    'VARYING',
    'TEXT',
    'BOOLEAN',
    'BOOL',
    'DATE',
    'TIME',
    'TIMESTAMP',
    'TIMESTAMPTZ',
    'INTERVAL',
    'JSON',
    'JSONB',
    'UUID',
    'BYTEA',
    'TSVECTOR',
    'TSQUERY',
    // Transactions & Diagnostics
    'BEGIN',
    'COMMIT',
    'ROLLBACK',
    'SAVEPOINT',
    'RELEASE',
    'FOR',
    'SHARE',
    'NOWAIT',
    'SKIP',
    'LOCKED',
    'EXPLAIN',
    'ANALYZE',
])

const KEYWORDS_WITH_SPACE_BEFORE_LPAREN = new Set([
    'IN',
    'NOT',
    'AND',
    'OR',
    'WHERE',
    'ON',
    'HAVING',
    'VALUES',
    'KEY',
    'UNIQUE',
    'CHECK',
    'CONFLICT',
    'FROM',
    'SELECT',
    'SET',
    'EXISTS',
    'USING',
    'ANY',
    'ALL',
    'SOME',
    'CASE',
    'WHEN',
    'THEN',
    'ELSE',
    'RETURN',
    'RETURNING',
    'AS',
])

const TOP_LEVEL_PHRASES: { words: string[]; isJoin?: boolean }[] = [
    { words: ['LEFT', 'OUTER', 'JOIN'], isJoin: true },
    { words: ['RIGHT', 'OUTER', 'JOIN'], isJoin: true },
    { words: ['FULL', 'OUTER', 'JOIN'], isJoin: true },
    { words: ['DO', 'UPDATE', 'SET'] },
    { words: ['INNER', 'JOIN'], isJoin: true },
    { words: ['LEFT', 'JOIN'], isJoin: true },
    { words: ['RIGHT', 'JOIN'], isJoin: true },
    { words: ['FULL', 'JOIN'], isJoin: true },
    { words: ['CROSS', 'JOIN'], isJoin: true },
    { words: ['GROUP', 'BY'] },
    { words: ['ORDER', 'BY'] },
    { words: ['INSERT', 'INTO'] },
    { words: ['DELETE', 'FROM'] },
    { words: ['ON', 'CONFLICT'] },
    { words: ['DO', 'NOTHING'] },
    { words: ['ALTER', 'TABLE'] },
    { words: ['DROP', 'TABLE'] },
    { words: ['CREATE', 'TABLE'] },
    { words: ['UNION', 'ALL'] },
]

const SINGLE_TOP_LEVEL_CLAUSES = new Set([
    'SELECT',
    'FROM',
    'JOIN',
    'WHERE',
    'HAVING',
    'LIMIT',
    'OFFSET',
    'VALUES',
    'UPDATE',
    'SET',
    'RETURNING',
    'UNION',
    'BEGIN',
    'COMMIT',
    'ROLLBACK',
])

const ALTER_SUB_PHRASES: string[][] = [
    ['ADD', 'COLUMN'],
    ['ALTER', 'COLUMN'],
    ['DROP', 'COLUMN'],
    ['ADD', 'CONSTRAINT'],
    ['DROP', 'CONSTRAINT'],
    ['RENAME', 'COLUMN'],
    ['RENAME', 'TO'],
]

const NO_SPACE_AROUND_OPERATORS = new Set(['::', '->', '->>'])

const tokenizeSql = (input: string): SqlToken[] => {
    const tokens: SqlToken[] = []
    const len = input.length
    let i = 0

    while (i < len) {
        const ch = input[i]!

        // Whitespace
        if (/\s/.test(ch)) {
            i++
            continue
        }

        // Line comment: -- ...
        if (ch === '-' && input[i + 1] === '-') {
            const start = i
            i += 2
            while (i < len && input[i] !== '\n') i++
            const value = input.slice(start, i)
            tokens.push({ type: 'line-comment', value, upper: value })
            continue
        }

        // Block comment: /* ... */
        if (ch === '/' && input[i + 1] === '*') {
            const start = i
            i += 2
            while (i < len && !(input[i] === '*' && input[i + 1] === '/')) {
                i++
            }
            if (i < len) i += 2
            const value = input.slice(start, i)
            tokens.push({ type: 'block-comment', value, upper: value })
            continue
        }

        // Single-quoted string literal (supports '' escapes)
        if (ch === "'") {
            const start = i
            i++
            while (i < len) {
                if (input[i] === "'") {
                    if (input[i + 1] === "'") {
                        i += 2
                        continue
                    }
                    i++
                    break
                }
                i++
            }
            const value = input.slice(start, i)
            tokens.push({ type: 'string', value, upper: value })
            continue
        }

        // Double-quoted identifier (supports "" escapes)
        if (ch === '"') {
            const start = i
            i++
            while (i < len) {
                if (input[i] === '"') {
                    if (input[i + 1] === '"') {
                        i += 2
                        continue
                    }
                    i++
                    break
                }
                i++
            }
            const value = input.slice(start, i)
            tokens.push({ type: 'quoted-ident', value, upper: value })
            continue
        }

        // Punctuation
        if (ch === '(') {
            tokens.push({ type: 'lparen', value: '(', upper: '(' })
            i++
            continue
        }
        if (ch === ')') {
            tokens.push({ type: 'rparen', value: ')', upper: ')' })
            i++
            continue
        }
        if (ch === ',') {
            tokens.push({ type: 'comma', value: ',', upper: ',' })
            i++
            continue
        }
        if (ch === ';') {
            tokens.push({ type: 'semicolon', value: ';', upper: ';' })
            i++
            continue
        }
        if (ch === '.') {
            tokens.push({ type: 'dot', value: '.', upper: '.' })
            i++
            continue
        }

        // Multi-char operators
        let matchedOp: string | null = null
        for (const op of MULTI_CHAR_OPERATORS) {
            if (input.startsWith(op, i)) {
                matchedOp = op
                break
            }
        }
        if (matchedOp) {
            tokens.push({ type: 'operator', value: matchedOp, upper: matchedOp })
            i += matchedOp.length
            continue
        }

        // Single-char operators
        if (SINGLE_CHAR_OPERATORS.has(ch)) {
            tokens.push({ type: 'operator', value: ch, upper: ch })
            i++
            continue
        }

        // Numbers
        if (/[0-9]/.test(ch)) {
            const start = i
            while (i < len && /[0-9]/.test(input[i]!)) i++
            if (input[i] === '.' && /[0-9]/.test(input[i + 1] ?? '')) {
                i++
                while (i < len && /[0-9]/.test(input[i]!)) i++
            }
            const value = input.slice(start, i)
            tokens.push({ type: 'number', value, upper: value })
            continue
        }

        // Words (keywords or identifiers)
        if (/[a-zA-Z_]/.test(ch)) {
            const start = i
            i++
            while (i < len && /[a-zA-Z0-9_$]/.test(input[i]!)) i++
            const value = input.slice(start, i)
            tokens.push({ type: 'word', value, upper: value.toUpperCase() })
            continue
        }

        // Fallback for any unexpected character (preserves text faithfully)
        tokens.push({ type: 'operator', value: ch, upper: ch })
        i++
    }

    return tokens
}

const matchWordsAt = (tokens: SqlToken[], idx: number, words: string[]): boolean => {
    if (idx + words.length > tokens.length) return false
    for (let k = 0; k < words.length; k++) {
        const tok = tokens[idx + k]
        if (!tok || tok.type !== 'word' || tok.upper !== words[k]) {
            return false
        }
    }
    return true
}

const isUnarySignContext = (prev: SqlToken | null): boolean => {
    if (!prev) return true
    if (
        prev.type === 'operator' ||
        prev.type === 'lparen' ||
        prev.type === 'comma' ||
        prev.type === 'semicolon'
    ) {
        return true
    }
    if (prev.type === 'word' && SQL_KEYWORDS.has(prev.upper)) {
        return true
    }
    return false
}

export const formatSql = (input: string): string => {
    if (!input || !input.trim()) return input

    try {
        const tokens = tokenizeSql(input)
        if (tokens.length === 0) return input.trim()

        let out = ''
        let parenDepth = 0
        let inCreateTable = false
        let inCreateTableBody = false
        let inJoinClause = false
        let inWhereOrHaving = false
        let afterBetween = false
        let inAlterTable = false
        let inInsertHeader = false
        let prevToken: SqlToken | null = null
        let prevWasUnarySign = false

        const isAtLineStart = () => out.length === 0 || out.endsWith('\n')
        const trimTrailingSpaces = () => {
            out = out.replace(/[ \t]+$/, '')
        }
        const appendNewline = (indent = '') => {
            trimTrailingSpaces()
            if (out.length > 0) {
                out += '\n'
            }
            out += indent
        }
        const appendSpaceIfNeeded = () => {
            if (out.length === 0 || out.endsWith('\n') || out.endsWith(' ')) return
            out += ' '
        }

        const resetStatementFlags = () => {
            inCreateTable = false
            inCreateTableBody = false
            inJoinClause = false
            inWhereOrHaving = false
            afterBetween = false
            inAlterTable = false
            inInsertHeader = false
        }

        const formatWordText = (tok: SqlToken, prev: SqlToken | null): string => {
            // Non mettere mai in maiuscolo il nome di colonna/attributo dopo un punto (es. u.type)
            if (prev?.type === 'dot') return tok.value
            return SQL_KEYWORDS.has(tok.upper) ? tok.upper : tok.value
        }

        let i = 0
        while (i < tokens.length) {
            const tok = tokens[i]!

            // Commenti di linea: preserva integralmente e vai a capo dopo
            if (tok.type === 'line-comment') {
                if (!isAtLineStart()) {
                    appendSpaceIfNeeded()
                }
                out += tok.value
                const nextIndent = inCreateTableBody ? '  ' : ''
                if (i < tokens.length - 1) {
                    appendNewline(nextIndent)
                }
                prevToken = tok
                prevWasUnarySign = false
                i++
                continue
            }

            // Commenti a blocco: preserva integralmente
            if (tok.type === 'block-comment') {
                if (!isAtLineStart()) {
                    appendSpaceIfNeeded()
                }
                out += tok.value
                prevToken = tok
                prevWasUnarySign = false
                i++
                continue
            }

            // Punto e virgola: chiusura istruzione + riga vuota prima della successiva
            if (tok.type === 'semicolon') {
                trimTrailingSpaces()
                out += ';'
                parenDepth = 0
                resetStatementFlags()
                if (i < tokens.length - 1) {
                    out += '\n\n'
                }
                prevToken = tok
                prevWasUnarySign = false
                i++
                continue
            }

            // Gestione parentesi in CREATE TABLE (...) e normali
            if (tok.type === 'lparen') {
                if (inCreateTable && parenDepth === 0) {
                    appendSpaceIfNeeded()
                    out += '('
                    parenDepth = 1
                    inCreateTableBody = true
                    appendNewline('  ')
                } else {
                    const needsSpace =
                        inInsertHeader ||
                        (prevToken !== null &&
                            ((prevToken.type === 'word' &&
                                KEYWORDS_WITH_SPACE_BEFORE_LPAREN.has(prevToken.upper)) ||
                                (prevToken.type === 'operator' &&
                                    !NO_SPACE_AROUND_OPERATORS.has(prevToken.value)) ||
                                prevToken.type === 'comma'))
                    if (needsSpace && !isAtLineStart()) {
                        appendSpaceIfNeeded()
                    }
                    out += '('
                    parenDepth++
                }
                prevToken = tok
                prevWasUnarySign = false
                i++
                continue
            }

            if (tok.type === 'rparen') {
                if (inCreateTableBody && parenDepth === 1) {
                    parenDepth = 0
                    inCreateTableBody = false
                    inCreateTable = false
                    appendNewline('')
                    out += ')'
                } else {
                    trimTrailingSpaces()
                    out += ')'
                    parenDepth = Math.max(0, parenDepth - 1)
                    if (inInsertHeader && parenDepth === 0) {
                        inInsertHeader = false
                    }
                }
                prevToken = tok
                prevWasUnarySign = false
                i++
                continue
            }

            // Virgole
            if (tok.type === 'comma') {
                trimTrailingSpaces()
                if (inCreateTableBody && parenDepth === 1) {
                    out += ',\n  '
                } else {
                    out += ','
                }
                prevToken = tok
                prevWasUnarySign = false
                i++
                continue
            }

            // Punto (table.column)
            if (tok.type === 'dot') {
                trimTrailingSpaces()
                out += '.'
                prevToken = tok
                prevWasUnarySign = false
                i++
                continue
            }

            // Operatori (gestendo ::, ->, ->> senza spazi e segno unario es. -5)
            if (tok.type === 'operator') {
                if (NO_SPACE_AROUND_OPERATORS.has(tok.value)) {
                    trimTrailingSpaces()
                    out += tok.value
                    prevToken = tok
                    prevWasUnarySign = false
                    i++
                    continue
                }

                const isUnary =
                    (tok.value === '-' || tok.value === '+') &&
                    isUnarySignContext(prevToken)
                if (!isAtLineStart() && prevToken?.type !== 'lparen') {
                    appendSpaceIfNeeded()
                }
                out += tok.value
                prevToken = tok
                prevWasUnarySign = isUnary
                i++
                continue
            }

            // Clausole top-level e sotto-clausole (solo a parenDepth === 0)
            if (parenDepth === 0 && tok.type === 'word') {
                // 1. Frasi multi-parola top-level
                let matchedTopPhrase: { words: string[]; isJoin?: boolean } | null = null
                for (const phrase of TOP_LEVEL_PHRASES) {
                    if (matchWordsAt(tokens, i, phrase.words)) {
                        matchedTopPhrase = phrase
                        break
                    }
                }

                if (matchedTopPhrase) {
                    const joined = matchedTopPhrase.words.join(' ')
                    if (!isAtLineStart()) {
                        appendNewline('')
                    }
                    out += joined

                    inJoinClause = Boolean(matchedTopPhrase.isJoin)
                    inWhereOrHaving = false
                    afterBetween = false
                    inInsertHeader = joined === 'INSERT INTO'

                    if (joined === 'CREATE TABLE') {
                        inCreateTable = true
                    }
                    if (joined === 'ALTER TABLE') {
                        inAlterTable = true
                    }
                    if (joined === 'DO UPDATE SET' || joined === 'DO NOTHING') {
                        inInsertHeader = false
                    }

                    prevToken = tokens[i + matchedTopPhrase.words.length - 1]!
                    prevWasUnarySign = false
                    i += matchedTopPhrase.words.length
                    continue
                }

                // 2. Sotto-clausole indentate in ALTER TABLE
                if (inAlterTable) {
                    let matchedAlterSub: string[] | null = null
                    for (const sub of ALTER_SUB_PHRASES) {
                        if (matchWordsAt(tokens, i, sub)) {
                            matchedAlterSub = sub
                            break
                        }
                    }
                    if (matchedAlterSub) {
                        appendNewline('  ')
                        out += matchedAlterSub.join(' ')
                        prevToken = tokens[i + matchedAlterSub.length - 1]!
                        prevWasUnarySign = false
                        i += matchedAlterSub.length
                        continue
                    }
                }

                // 3. Sotto-clausola ON (solo per JOIN, mai in ON DELETE / ON UPDATE / ON CONFLICT / DISTINCT ON)
                if (tok.upper === 'ON' && inJoinClause) {
                    const nextTok = tokens[i + 1]
                    const isDdlOrConflictOn =
                        nextTok?.type === 'word' &&
                        (nextTok.upper === 'DELETE' ||
                            nextTok.upper === 'UPDATE' ||
                            nextTok.upper === 'CONFLICT')
                    if (!isDdlOrConflictOn) {
                        appendNewline('  ')
                        out += 'ON'
                        inJoinClause = false
                        prevToken = tok
                        prevWasUnarySign = false
                        i++
                        continue
                    }
                }

                // 4. Sotto-clausole AND / OR in WHERE o HAVING (rispettando BETWEEN a AND b)
                if ((tok.upper === 'AND' || tok.upper === 'OR') && inWhereOrHaving) {
                    if (tok.upper === 'AND' && afterBetween) {
                        afterBetween = false
                        appendSpaceIfNeeded()
                        out += 'AND'
                    } else {
                        appendNewline('  ')
                        out += tok.upper
                    }
                    prevToken = tok
                    prevWasUnarySign = false
                    i++
                    continue
                }

                // 5. Clausole singole top-level
                if (SINGLE_TOP_LEVEL_CLAUSES.has(tok.upper)) {
                    // Evita di mandare a capo SET dentro "ON DELETE SET NULL" / "ON UPDATE SET DEFAULT"
                    const isReferentialSet =
                        tok.upper === 'SET' &&
                        prevToken?.type === 'word' &&
                        (prevToken.upper === 'DELETE' || prevToken.upper === 'UPDATE')

                    if (!isReferentialSet) {
                        if (!isAtLineStart()) {
                            appendNewline('')
                        }
                        out += tok.upper

                        if (tok.upper === 'JOIN') {
                            inJoinClause = true
                            inWhereOrHaving = false
                        } else if (tok.upper === 'WHERE' || tok.upper === 'HAVING') {
                            inWhereOrHaving = true
                            inJoinClause = false
                            afterBetween = false
                        } else {
                            inWhereOrHaving = false
                            inJoinClause = false
                            afterBetween = false
                        }

                        if (tok.upper === 'VALUES') {
                            inInsertHeader = false
                        }

                        prevToken = tok
                        prevWasUnarySign = false
                        i++
                        continue
                    }
                }

                if (tok.upper === 'BETWEEN' && inWhereOrHaving) {
                    afterBetween = true
                }
            }

            // Emissione standard di word / number / string / quoted-ident
            const noSpaceBefore =
                isAtLineStart() ||
                prevToken?.type === 'lparen' ||
                prevToken?.type === 'dot' ||
                (prevToken?.type === 'operator' &&
                    NO_SPACE_AROUND_OPERATORS.has(prevToken.value)) ||
                prevWasUnarySign

            if (!noSpaceBefore) {
                appendSpaceIfNeeded()
            }

            if (tok.type === 'word') {
                out += formatWordText(tok, prevToken)
            } else {
                out += tok.value
            }

            prevToken = tok
            prevWasUnarySign = false
            i++
        }

        return out.replace(/[ \t]+\n/g, '\n').trim()
    } catch {
        return input
    }
}
