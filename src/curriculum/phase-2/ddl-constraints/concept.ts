import type { ConceptConfig } from '../../types'

export const concept: ConceptConfig = {
    id: 'ddl-constraints',
    phase: 2,
    area: 'Struttura (DDL) & Dati (DML)',
    title: 'Chiave Primaria (PK) e Vincoli (NOT NULL, UNIQUE, CHECK)',
    subtitle: 'Proteggere i dati con regole automatiche direttamente in PostgreSQL',
    available: true,
    defaultTable: 'studenti',
    seedSql: '',
    starterQuery: `CREATE TABLE IF NOT EXISTS studenti (
  id SERIAL PRIMARY KEY,
  email VARCHAR(100) UNIQUE NOT NULL,
  nome VARCHAR(60) NOT NULL,
  eta INT CHECK (eta >= 14),
  attivo BOOLEAN DEFAULT true
);`,
    summary:
        'I vincoli impediscono di salvare dati sporchi o incoerenti: PRIMARY KEY (singola con SERIAL / GENERATED ALWAYS AS IDENTITY o composita su più colonne) identifica ogni riga, NOT NULL vieta valori vuoti, UNIQUE impedisce duplicati, CHECK impone regole personalizzate e DEFAULT assegna un valore automatico. Ogni violazione restituisce un codice SQLSTATE (il codice di errore standard a 5 caratteri di PostgreSQL).',
    challenges: [
        {
            id: 'con1',
            prompt: 'Prova a inserire uno studente con eta = 10 per violare il vincolo CHECK, poi clicca "Ispeziona nello Schema".',
            hint: "INSERT INTO studenti (email, nome, eta) VALUES ('diego@mail.it', 'Diego', 10);",
            validate: (ctx) =>
                ctx.lastErrorSqlState === '23514' &&
                /\binsert\b/i.test(ctx.lastSql) &&
                /\bstudenti\b/i.test(ctx.lastSql),
        },
        {
            id: 'con2',
            prompt: 'Inserisci uno studente valido (eta = 22) senza passare la colonna "attivo" e osserva il DEFAULT applicato.',
            hint: "INSERT INTO studenti (email, nome, eta) VALUES ('gabriella@mail.it', 'Gabriella', 22);",
            validate: (ctx) => {
                if (ctx.lastErrorSqlState !== null) return false
                if (ctx.schema?.tableName !== 'studenti') return false
                if (!/\binsert\s+into\s+"?studenti"?/i.test(ctx.lastSql)) return false
                if (/\battivo\b/i.test(ctx.lastSql)) return false
                return ctx.sourceRows.some(
                    (r) => r.attivo === true && r.eta !== null && Number(r.eta) >= 14
                )
            },
        },
        {
            id: 'con3',
            prompt: 'Prova a inserire un altro studente con la stessa email per far scattare il vincolo UNIQUE.',
            hint: "INSERT INTO studenti (email, nome, eta) VALUES ('gabriella@mail.it', 'Marco', 25);",
            validate: (ctx) =>
                ctx.lastErrorSqlState === '23505' && /\bstudenti\b/i.test(ctx.lastSql),
        },
        {
            id: 'con4',
            prompt: 'Crea una tabella "iscrizioni" con PRIMARY KEY composita su (studente_id, corso_id) e prova a inserire due volte la coppia (1, 101) per vedere il blocco.',
            hint: 'Prima esegui: CREATE TABLE iscrizioni (studente_id INT, corso_id INT, PRIMARY KEY (studente_id, corso_id)); poi esegui due volte: INSERT INTO iscrizioni (studente_id, corso_id) VALUES (1, 101);',
            validate: (ctx) =>
                ctx.lastErrorSqlState === '23505' &&
                ctx.tables.includes('iscrizioni') &&
                /\binsert\b/i.test(ctx.lastSql) &&
                /\biscrizioni\b/i.test(ctx.lastSql) &&
                ctx.schema?.tableName === 'iscrizioni' &&
                ctx.schema.primaryKeyColumns.includes('studente_id') &&
                ctx.schema.primaryKeyColumns.includes('corso_id'),
        },
    ],
}
