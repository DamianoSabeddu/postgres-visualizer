import type { ConceptConfig } from '../../types'

export const concept: ConceptConfig = {
    id: 'ddl-basics',
    phase: 2,
    area: 'Struttura (DDL) & Dati (DML)',
    title: 'Struttura (DDL): Creare e Modificare Tabelle',
    subtitle: 'CREATE TABLE, tipi di dato base, ALTER TABLE (ADD / ALTER TYPE / DROP) e DROP TABLE',
    available: true,
    defaultTable: 'libri',
    seedSql: '',
    starterQuery: `CREATE TABLE IF NOT EXISTS libri (
  id SERIAL PRIMARY KEY,
  titolo VARCHAR(100),
  autore VARCHAR(60),
  anno INT
);`,
    summary:
        'I comandi di Struttura — chiamati DDL (Data Definition Language) — definiscono lo scheletro del database: si parte dalla scelta dei tipi di dato (INT, NUMERIC, VARCHAR/TEXT, BOOLEAN, TIMESTAMPTZ), poi CREATE TABLE crea una nuova tabella, ALTER TABLE ne modifica la struttura e DROP TABLE la elimina.',
    challenges: [
        {
            id: 'ddlb1',
            prompt: 'Aggiungi una colonna "pagine" di tipo INT alla tabella libri e osservala comparire in verde.',
            hint: 'ALTER TABLE libri ADD COLUMN pagine INT;',
            validate: (ctx) => {
                if (ctx.lastErrorSqlState !== null) return false
                if (ctx.schema?.tableName !== 'libri') return false
                return ctx.schema.columns.some(
                    (c) => c.name === 'pagine' && c.dataType.toLowerCase().includes('int')
                )
            },
        },
        {
            id: 'ddlb2',
            prompt: 'Rimuovi la colonna "anno" dalla tabella libri.',
            hint: 'ALTER TABLE libri DROP COLUMN anno;',
            validate: (ctx) => {
                if (ctx.lastErrorSqlState !== null) return false
                if (ctx.schema?.tableName !== 'libri') return false
                return !ctx.schema.columns.some((c) => c.name === 'anno')
            },
        },
        {
            id: 'ddlb3',
            prompt: 'Crea una seconda tabella "autori" con id SERIAL PRIMARY KEY, nome TEXT e nazione VARCHAR(40).',
            hint: 'CREATE TABLE autori (id SERIAL PRIMARY KEY, nome TEXT, nazione VARCHAR(40));',
            validate: (ctx) => {
                if (ctx.lastErrorSqlState !== null) return false
                if (!ctx.tables.includes('autori') || ctx.schema?.tableName !== 'autori') {
                    return false
                }
                const idCol = ctx.schema.columns.find((c) => c.name === 'id')
                const nomeCol = ctx.schema.columns.find((c) => c.name === 'nome')
                const nazioneCol = ctx.schema.columns.find((c) => c.name === 'nazione')
                return Boolean(
                    idCol?.isPrimaryKey &&
                        nomeCol &&
                        nomeCol.dataType.toLowerCase() === 'text' &&
                        nazioneCol &&
                        nazioneCol.dataType.toLowerCase().includes('character varying')
                )
            },
        },
        {
            id: 'ddlb4',
            prompt: 'Modifica il tipo della colonna "titolo" della tabella libri da VARCHAR(100) a TEXT usando ALTER TABLE.',
            hint: 'ALTER TABLE libri ALTER COLUMN titolo TYPE TEXT;',
            validate: (ctx) => {
                if (ctx.lastErrorSqlState !== null) return false
                if (ctx.schema?.tableName !== 'libri') return false
                return ctx.schema.columns.some(
                    (c) => c.name === 'titolo' && c.dataType.toLowerCase() === 'text'
                )
            },
        },
    ],
}
