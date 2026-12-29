import type { ForeignKeyRelation, TableSchema, TableSnapshot } from '../services/db'
import type { GroupByAnalysis, JoinAnalysis } from '../services/ast'

export interface ValidationContext {
    rows: Record<string, any>[]
    fields: string[]
    schema: TableSchema | null
    tables: string[]
    lastErrorSqlState: string | null
    lastSql: string
    sourceRows: Record<string, any>[]
    tablesData?: Record<string, TableSnapshot>
    tablesSchemas?: Record<string, TableSchema>
    foreignKeys?: ForeignKeyRelation[]
    joinAnalysis?: JoinAnalysis | null
    groupByAnalysis?: GroupByAnalysis | null
}

export interface ConceptChallenge {
    id: string
    prompt: string
    hint: string
    validate?: (ctx: ValidationContext) => boolean
}

const sameSortedStrings = (actual: string[], expected: string[]): boolean => {
    if (actual.length !== expected.length) return false
    const a = [...actual].sort()
    const b = [...expected].sort()
    return a.every((val, idx) => val === b[idx])
}

const sameExactStrings = (actual: string[], expected: string[]): boolean => {
    if (actual.length !== expected.length) return false
    return actual.every((val, idx) => val === expected[idx])
}

const rowContainsAllStrings = (row: Record<string, any>, expected: string[]): boolean => {
    const values = Object.values(row)
        .filter((val) => val !== null && val !== undefined)
        .map((val) => String(val).trim())
    return expected.every((target) => values.includes(target))
}

const rowHasNullValue = (row: Record<string, any>): boolean => {
    return Object.values(row).some((val) => val === null || val === undefined)
}

const getJoinedTableSet = (joinAnalysis?: JoinAnalysis | null): Set<string> => {
    const set = new Set<string>()
    if (!joinAnalysis) return set
    set.add(joinAnalysis.baseTable.name.toLowerCase())
    for (const join of joinAnalysis.joins) {
        set.add(join.table.toLowerCase())
    }
    return set
}

const rowMatchesLabelAndNumbers = (
    row: Record<string, any>,
    expectedLabel: string,
    expectedNumbers: number[]
): boolean => {
    const vals = Object.values(row)
    const hasLabel = vals.some(
        (v) => v !== null && v !== undefined && String(v).trim() === expectedLabel
    )
    if (!hasLabel) return false

    const numericVals: number[] = []
    for (const v of vals) {
        if (v === null || v === undefined || typeof v === 'boolean') continue
        const str = String(v).trim()
        if (!str || str === expectedLabel) continue
        const parsed = Number(str)
        if (!Number.isNaN(parsed)) {
            numericVals.push(parsed)
        }
    }

    const usedIndexes = new Set<number>()
    for (const target of expectedNumbers) {
        const idx = numericVals.findIndex(
            (num, i) => !usedIndexes.has(i) && Math.abs(num - target) < 0.01
        )
        if (idx === -1) return false
        usedIndexes.add(idx)
    }
    return true
}

const hasGroupByColumnNamed = (
    analysis: GroupByAnalysis | null | undefined,
    columnName: string
): boolean => {
    if (!analysis) return false
    const target = columnName.toLowerCase()
    return analysis.groupByColumns.some((col) => {
        const clean = col.toLowerCase().replace(/"/g, '').trim()
        return clean === target || clean.endsWith(`.${target}`)
    })
}

export type VisualizerMode = 'table' | 'schema' | 'relations' | 'joins' | 'groupby'

export interface ConceptConfig {
    id: string
    phase: 1 | 2 | 3 | 4 | 5
    area:
    | 'Fondamenti'
    | 'Struttura (DDL) & Dati (DML)'
    | 'Relazioni'
    | 'Aggregazioni & Transazioni'
    | 'Indici & JSONB'
    title: string
    subtitle: string
    available: boolean
    visualizerMode?: VisualizerMode
    defaultTable: string
    seedSql: string
    starterQuery: string
    summary: string
    challenges: ConceptChallenge[]
}

export const ROADMAP_CONCEPTS: ConceptConfig[] = [
    // --- FASE 1: ATTIVE ---
    {
        id: 'select-where-basics',
        phase: 1,
        area: 'Fondamenti',
        title: 'Leggere e Filtrare i Dati (SELECT e WHERE)',
        subtitle: 'Come è fatta una tabella, come scegliere le colonne e filtrare le righe',
        available: true,
        defaultTable: 'utenti',
        seedSql: `
      CREATE TABLE utenti (
        id SERIAL PRIMARY KEY,
        nome VARCHAR(50) NOT NULL,
        ruolo VARCHAR(20) NOT NULL,
        attivo BOOLEAN DEFAULT true
      );
      INSERT INTO utenti (nome, ruolo, attivo) VALUES
        ('Damiano', 'Admin', true),
        ('Mario', 'User', true),
        ('Luigi', 'User', false),
        ('Claudia', 'Editor', true);
    `,
        starterQuery: "SELECT nome, ruolo FROM utenti WHERE ruolo = 'User' AND attivo = true;",
        summary:
            'La clausola WHERE scarta le righe che non soddisfano il predicato logico (Restrizione), mentre la SELECT estrae solo gli attributi richiesti (Proiezione).',
        challenges: [
            {
                id: 'c1',
                prompt: "Estrai solo i nomi degli utenti che NON hanno ruolo 'User'.",
                hint: "Usa l'operatore <> oppure != nella clausola WHERE.",
                validate: (ctx) => {
                    if (ctx.lastErrorSqlState !== null) return false
                    if (!sameExactStrings(ctx.fields, ['nome'])) return false
                    const names = ctx.rows.map((r) => String(r.nome))
                    return sameSortedStrings(names, ['Damiano', 'Claudia'])
                },
            },
            {
                id: 'c2',
                prompt: "Mostra tutte le colonne degli utenti che hanno ruolo 'Admin' oppure non sono attivi (attivo = false).",
                hint: "Usa SELECT * FROM utenti WHERE ruolo = 'Admin' OR attivo = false;",
                validate: (ctx) => {
                    if (ctx.lastErrorSqlState !== null) return false
                    const requiredFields = ['id', 'nome', 'ruolo', 'attivo']
                    if (!requiredFields.every((f) => ctx.fields.includes(f))) return false
                    const names = ctx.rows.map((r) => String(r.nome))
                    return sameSortedStrings(names, ['Damiano', 'Luigi'])
                },
            },
        ],
    },
    {
        id: 'data-types-ranges',
        phase: 1,
        area: 'Fondamenti',
        title: 'Filtri Avanzati (BETWEEN, IN, ILIKE e NULL)',
        subtitle: 'Intervalli con BETWEEN, liste con IN, ricerca testo ILIKE e gestione dei NULL',
        available: true,
        defaultTable: 'prodotti',
        seedSql: `
      CREATE TABLE prodotti (
        id SERIAL PRIMARY KEY,
        nome VARCHAR(60) NOT NULL,
        categoria VARCHAR(30) NOT NULL,
        prezzo NUMERIC(10, 2) NOT NULL,
        sconto NUMERIC(5, 2)
      );
      INSERT INTO prodotti (nome, categoria, prezzo, sconto) VALUES
        ('Tastiera Meccanica', 'Hardware', 129.90, 10.00),
        ('Monitor 27" 4K', 'Hardware', 349.00, NULL),
        ('Licenza IDE Pro', 'Software', 89.00, 15.00),
        ('Mouse Ergonomico', 'Hardware', 59.50, NULL),
        ('Corso SQL Avanzato', 'Formazione', 45.00, 5.00);
    `,
        starterQuery:
            'SELECT nome, prezzo FROM prodotti WHERE prezzo BETWEEN 50 AND 150 AND sconto IS NOT NULL;',
        summary:
            'In SQL NULL rappresenta un valore sconosciuto: non si confronta mai con = NULL, ma esclusivamente con IS NULL o IS NOT NULL.',
        challenges: [
            {
                id: 'p1',
                prompt: 'Seleziona nome e categoria dei prodotti che non hanno alcuno sconto applicato.',
                hint: 'Filtra con sconto IS NULL.',
                validate: (ctx) => {
                    if (ctx.lastErrorSqlState !== null) return false
                    if (!sameSortedStrings(ctx.fields, ['nome', 'categoria'])) return false
                    const names = ctx.rows.map((r) => String(r.nome))
                    return sameSortedStrings(names, ['Monitor 27" 4K', 'Mouse Ergonomico'])
                },
            },
            {
                id: 'p2',
                prompt: "Mostra tutti i prodotti nelle categorie 'Software' o 'Formazione'.",
                hint: "Usa categoria IN ('Software', 'Formazione').",
                validate: (ctx) => {
                    if (ctx.lastErrorSqlState !== null) return false
                    if (!ctx.fields.includes('nome')) return false
                    const names = ctx.rows.map((r) => String(r.nome))
                    return sameSortedStrings(names, ['Corso SQL Avanzato', 'Licenza IDE Pro'])
                },
            },
        ],
    },
    {
        id: 'sorting-pagination-distinct',
        phase: 1,
        area: 'Fondamenti',
        title: 'Ordinamento (ORDER BY), Paginazione (LIMIT/OFFSET) e DISTINCT',
        subtitle: 'Ordinare i risultati su più colonne, paginare con LIMIT/OFFSET e rimuovere duplicati con DISTINCT',
        available: true,
        defaultTable: 'catalogo',
        seedSql: `
      CREATE TABLE catalogo (
        id SERIAL PRIMARY KEY,
        prodotto VARCHAR(60) NOT NULL,
        categoria VARCHAR(30) NOT NULL,
        prezzo NUMERIC(10, 2) NOT NULL,
        valutazione NUMERIC(2, 1)
      );
      INSERT INTO catalogo (prodotto, categoria, prezzo, valutazione) VALUES
        ('Cuffie Studio', 'Audio', 149.00, 4.8),
        ('Microfono USB', 'Audio', 89.00, 4.5),
        ('Webcam 4K', 'Video', 129.00, NULL),
        ('Lampada LED', 'Accessori', 39.00, 4.2),
        ('Speaker Mini', 'Audio', 59.00, 4.5),
        ('Trepiede Pro', 'Video', 49.00, 4.9);
    `,
        starterQuery:
            'SELECT prodotto, categoria, prezzo FROM catalogo ORDER BY categoria ASC, prezzo DESC LIMIT 4;',
        summary:
            'ORDER BY ordina le righe in uscita (ASC crescente, DESC decrescente, con NULLS FIRST/LAST per i valori mancanti), LIMIT e OFFSET estraggono una pagina di risultati, mentre DISTINCT elimina le righe duplicate dalla proiezione.',
        challenges: [
            {
                id: 's1',
                prompt: 'Ordina tutti i prodotti per valutazione decrescente, spingendo in fondo i prodotti senza valutazione (NULL).',
                hint: 'SELECT prodotto, valutazione FROM catalogo ORDER BY valutazione DESC NULLS LAST;',
                validate: (ctx) => {
                    if (ctx.lastErrorSqlState !== null) return false
                    if (!ctx.fields.includes('prodotto') || !ctx.fields.includes('valutazione')) {
                        return false
                    }
                    if (ctx.rows.length !== 6) return false
                    const [r0, r1, r2, r3, r4, r5] = ctx.rows
                    if (!r0 || !r1 || !r2 || !r3 || !r4 || !r5) return false
                    const midProducts = [String(r2.prodotto), String(r3.prodotto)]
                    return (
                        r0.prodotto === 'Trepiede Pro' &&
                        Number(r0.valutazione) === 4.9 &&
                        r1.prodotto === 'Cuffie Studio' &&
                        Number(r1.valutazione) === 4.8 &&
                        sameSortedStrings(midProducts, ['Microfono USB', 'Speaker Mini']) &&
                        Number(r2.valutazione) === 4.5 &&
                        Number(r3.valutazione) === 4.5 &&
                        r4.prodotto === 'Lampada LED' &&
                        Number(r4.valutazione) === 4.2 &&
                        r5.prodotto === 'Webcam 4K' &&
                        r5.valutazione === null
                    )
                },
            },
            {
                id: 's2',
                prompt: 'Mostra la seconda pagina di prodotti ordinati dal più costoso al più economico (2 prodotti per pagina).',
                hint: 'SELECT prodotto, prezzo FROM catalogo ORDER BY prezzo DESC LIMIT 2 OFFSET 2;',
                validate: (ctx) => {
                    if (ctx.lastErrorSqlState !== null) return false
                    if (!ctx.fields.includes('prodotto')) return false
                    const products = ctx.rows.map((r) => String(r.prodotto))
                    return sameExactStrings(products, ['Microfono USB', 'Speaker Mini'])
                },
            },
            {
                id: 's3',
                prompt: 'Estrai l’elenco delle categorie uniche presenti nel catalogo, ordinate alfabeticamente dalla A alla Z.',
                hint: 'SELECT DISTINCT categoria FROM catalogo ORDER BY categoria ASC;',
                validate: (ctx) => {
                    if (ctx.lastErrorSqlState !== null) return false
                    if (!sameExactStrings(ctx.fields, ['categoria'])) return false
                    const categories = ctx.rows.map((r) => String(r.categoria))
                    return sameExactStrings(categories, ['Accessori', 'Audio', 'Video'])
                },
            },
            {
                id: 's4',
                prompt: 'Estrai il prodotto più costoso di ogni categoria (colonne categoria, prodotto e prezzo) usando DISTINCT ON, ordinato per categoria dalla A alla Z.',
                hint: 'SELECT DISTINCT ON (categoria) categoria, prodotto, prezzo FROM catalogo ORDER BY categoria ASC, prezzo DESC;',
                validate: (ctx) => {
                    if (ctx.lastErrorSqlState !== null) return false
                    if (!/\bdistinct\s+on\b/i.test(ctx.lastSql)) return false
                    if (!sameSortedStrings(ctx.fields, ['categoria', 'prodotto', 'prezzo'])) {
                        return false
                    }
                    if (ctx.rows.length !== 3) return false
                    const [r0, r1, r2] = ctx.rows
                    if (!r0 || !r1 || !r2) return false
                    return (
                        r0.categoria === 'Accessori' &&
                        r0.prodotto === 'Lampada LED' &&
                        Number(r0.prezzo) === 39 &&
                        r1.categoria === 'Audio' &&
                        r1.prodotto === 'Cuffie Studio' &&
                        Number(r1.prezzo) === 149 &&
                        r2.categoria === 'Video' &&
                        r2.prodotto === 'Webcam 4K' &&
                        Number(r2.prezzo) === 129
                    )
                },
            },
        ],
    },

    // --- FASE 2: 3 LEZIONI PROGRESSIVE ---
    {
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
    },
    {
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
    },
    {
        id: 'dml-mutations-returning',
        phase: 2,
        area: 'Struttura (DDL) & Dati (DML)',
        title: 'Dati (DML): INSERT, UPDATE, DELETE e RETURNING',
        subtitle: 'Diff visivo delle modifiche, versioni delle righe (MVCC e ctid) e inserisci-o-aggiorna (Upsert con ON CONFLICT)',
        available: true,
        defaultTable: 'magazzino',
        seedSql: `
      CREATE TABLE magazzino (
        id SERIAL PRIMARY KEY,
        sku VARCHAR(20) UNIQUE NOT NULL,
        prodotto VARCHAR(60) NOT NULL,
        quantita INT NOT NULL CHECK (quantita >= 0),
        prezzo NUMERIC(10, 2) NOT NULL CHECK (prezzo > 0)
      );
      INSERT INTO magazzino (sku, prodotto, quantita, prezzo) VALUES
        ('KEY-01', 'Tastiera Meccanica', 12, 129.00),
        ('MON-27', 'Monitor 27" 4K', 5, 349.00),
        ('MOU-02', 'Mouse Ergonomico', 20, 59.50),
        ('USB-C9', 'Hub USB-C 9-in-1', 0, 39.90);
    `,
        starterQuery: `UPDATE magazzino
SET quantita = quantita + 10, prezzo = 119.00
WHERE sku = 'KEY-01'
RETURNING id, sku, quantita, prezzo;`,
        summary:
            'I comandi sui Dati — chiamati DML (Data Manipulation Language) — inseriscono, modificano ed eliminano le righe. In PostgreSQL, grazie al meccanismo MVCC (controllo della concorrenza multi-versione), un UPDATE crea una nuova versione fisica della riga spostandone il ctid (l’indirizzo fisico (pagina, posizione) sul disco); RETURNING restituisce subito le righe modificate e ON CONFLICT permette di eseguire un Upsert (UPDATE + INSERT in un solo comando).',
        challenges: [
            {
                id: 'dml1',
                prompt: 'Elimina i prodotti esauriti (quantita = 0) restituendo sku e prodotto eliminati.',
                hint: 'DELETE FROM magazzino WHERE quantita = 0 RETURNING sku, prodotto;',
                validate: (ctx) => {
                    if (ctx.lastErrorSqlState !== null) return false
                    if (!/\bdelete\b/i.test(ctx.lastSql)) return false
                    if (!sameSortedStrings(ctx.fields, ['sku', 'prodotto'])) return false
                    return ctx.rows.some(
                        (r) => r.sku === 'USB-C9' && r.prodotto === 'Hub USB-C 9-in-1'
                    )
                },
            },
            {
                id: 'dml2',
                prompt: "Esegui un Upsert (INSERT che diventa UPDATE in caso di conflitto) su 'MON-27' che somma 3 unità alla quantità e aggiorna il prezzo a 329.00 se lo SKU esiste già.",
                hint: "INSERT INTO magazzino (sku, prodotto, quantita, prezzo) VALUES ('MON-27', 'Monitor 27\" 4K', 3, 329.00) ON CONFLICT (sku) DO UPDATE SET quantita = magazzino.quantita + EXCLUDED.quantita, prezzo = EXCLUDED.prezzo RETURNING *;",
                validate: (ctx) => {
                    if (ctx.lastErrorSqlState !== null) return false
                    if (
                        !/\bon\s+conflict\b/i.test(ctx.lastSql) ||
                        !/\bdo\s+update\b/i.test(ctx.lastSql)
                    ) {
                        return false
                    }
                    const candidateRows = ctx.rows.length > 0 ? ctx.rows : ctx.sourceRows
                    return candidateRows.some(
                        (r) =>
                            r.sku === 'MON-27' &&
                            Number(r.prezzo) === 329 &&
                            Number(r.quantita) >= 8
                    )
                },
            },
            {
                id: 'dml3',
                prompt: 'Prova a impostare quantita = -5 su un prodotto e osserva come il vincolo CHECK blocca la modifica.',
                hint: "UPDATE magazzino SET quantita = -5 WHERE sku = 'MOU-02';",
                validate: (ctx) =>
                    ctx.lastErrorSqlState === '23514' &&
                    /\bupdate\b/i.test(ctx.lastSql) &&
                    /\bmagazzino\b/i.test(ctx.lastSql) &&
                    /\bquantita\b/i.test(ctx.lastSql),
            },
        ],
    },

    // --- FASE 3: RELAZIONI ---
    {
        id: 'foreign-keys-cascade',
        phase: 3,
        area: 'Relazioni',
        title: 'Chiavi Estere (FOREIGN KEY) e azioni ON DELETE',
        subtitle: 'Normalizzazione, relazioni 1:N e M:N, REFERENCES e confronto tra RESTRICT, CASCADE e SET NULL',
        available: true,
        visualizerMode: 'relations',
        defaultTable: 'dipartimenti',
        seedSql: `
      CREATE TABLE dipartimenti (
        id SERIAL PRIMARY KEY,
        nome VARCHAR(60) NOT NULL UNIQUE
      );
      CREATE TABLE budget (
        id SERIAL PRIMARY KEY,
        importo NUMERIC(10, 2) NOT NULL,
        dipartimento_id INT NOT NULL REFERENCES dipartimenti(id) ON DELETE RESTRICT
      );
      CREATE TABLE progetti (
        id SERIAL PRIMARY KEY,
        titolo VARCHAR(80) NOT NULL,
        dipartimento_id INT NOT NULL REFERENCES dipartimenti(id) ON DELETE CASCADE
      );
      CREATE TABLE dipendenti (
        id SERIAL PRIMARY KEY,
        nome VARCHAR(60) NOT NULL,
        dipartimento_id INT REFERENCES dipartimenti(id) ON DELETE SET NULL
      );

      INSERT INTO dipartimenti (nome) VALUES
        ('Ingegneria'),
        ('Design'),
        ('Marketing');

      INSERT INTO budget (importo, dipartimento_id) VALUES
        (50000.00, 1);

      INSERT INTO progetti (titolo, dipartimento_id) VALUES
        ('Motore SQL', 1),
        ('App Mobile', 1),
        ('Nuovo Logo', 2),
        ('Campagna Web', 3);

      INSERT INTO dipendenti (nome, dipartimento_id) VALUES
        ('Damiano', 1),
        ('Claudia', 1),
        ('Marco', 2),
        ('Gabriella', 3);
    `,
        starterQuery: 'SELECT * FROM dipartimenti;',
        summary:
            'Una Chiave Esterna (FOREIGN KEY, abbreviata FK) collega una riga figlia alla Chiave Primaria di una tabella padre garantendo l’Integrità Referenziale: PostgreSQL impedisce collegamenti a id inesistenti (SQLSTATE 23503) e applica le azioni ON DELETE (RESTRICT, CASCADE, SET NULL, SET DEFAULT) quando viene eliminata una riga padre.',
        challenges: [
            {
                id: 'fk1',
                prompt: 'Prova a eliminare il dipartimento "Ingegneria" (id = 1) e osserva il blocco ON DELETE RESTRICT dalla tabella budget.',
                hint: 'DELETE FROM dipartimenti WHERE id = 1;',
                validate: (ctx) => {
                    if (
                        ctx.lastErrorSqlState !== '23503' &&
                        ctx.lastErrorSqlState !== '23001'
                    ) {
                        return false
                    }
                    if (!/\bdelete\b/i.test(ctx.lastSql)) return false
                    const dipartimenti = ctx.tablesData?.dipartimenti?.rows ?? []
                    return dipartimenti.some((r) => String(r.nome) === 'Ingegneria')
                },
            },
            {
                id: 'fk2',
                prompt: 'Elimina il dipartimento "Design" (id = 2) per vedere insieme ON DELETE CASCADE su progetti e ON DELETE SET NULL su dipendenti.',
                hint: 'DELETE FROM dipartimenti WHERE id = 2;',
                validate: (ctx) => {
                    if (ctx.lastErrorSqlState !== null) return false
                    const dipartimenti = ctx.tablesData?.dipartimenti?.rows ?? []
                    const progetti = ctx.tablesData?.progetti?.rows ?? []
                    const dipendenti = ctx.tablesData?.dipendenti?.rows ?? []

                    const designStillExists = dipartimenti.some(
                        (r) => String(r.nome) === 'Design'
                    )
                    const nuovoLogoStillExists = progetti.some(
                        (r) => String(r.titolo) === 'Nuovo Logo'
                    )
                    const marcoDetached = dipendenti.some(
                        (r) =>
                            String(r.nome) === 'Marco' &&
                            (r.dipartimento_id === null || r.dipartimento_id === undefined)
                    )
                    return !designStillExists && !nuovoLogoStillExists && marcoDetached
                },
            },
            {
                id: 'fk3',
                prompt: 'Ordine Top-Down: inserisci un nuovo dipartimento "Ricerca" in dipartimenti e poi aggiungi almeno un progetto in progetti collegato al suo id.',
                hint: "Prima esegui: INSERT INTO dipartimenti (nome) VALUES ('Ricerca'); poi inserisci il progetto con il suo id (es. INSERT INTO progetti (titolo, dipartimento_id) VALUES ('Prototipo AI', (SELECT id FROM dipartimenti WHERE nome = 'Ricerca'));).",
                validate: (ctx) => {
                    if (ctx.lastErrorSqlState !== null) return false
                    const dipartimenti = ctx.tablesData?.dipartimenti?.rows ?? []
                    const progetti = ctx.tablesData?.progetti?.rows ?? []
                    const ricerca = dipartimenti.find(
                        (r) => String(r.nome).trim().toLowerCase() === 'ricerca'
                    )
                    if (!ricerca || ricerca.id === null || ricerca.id === undefined) return false
                    return progetti.some(
                        (p) =>
                            p.dipartimento_id !== null &&
                            p.dipartimento_id !== undefined &&
                            Number(p.dipartimento_id) === Number(ricerca.id)
                    )
                },
            },
            {
                id: 'fk4',
                prompt: 'Relazione Molti-a-Molti (M:N): crea la tabella ponte "assegnazioni" con dipendente_id (REFERENCES dipendenti(id) ON DELETE CASCADE), progetto_id (REFERENCES progetti(id) ON DELETE CASCADE) e chiave primaria o vincolo UNIQUE composto su (dipendente_id, progetto_id).',
                hint: 'CREATE TABLE assegnazioni (dipendente_id INT NOT NULL REFERENCES dipendenti(id) ON DELETE CASCADE, progetto_id INT NOT NULL REFERENCES progetti(id) ON DELETE CASCADE, PRIMARY KEY (dipendente_id, progetto_id));',
                validate: (ctx) => {
                    if (ctx.lastErrorSqlState !== null) return false
                    const schema = ctx.tablesSchemas?.assegnazioni
                    if (!schema) return false

                    const fks = (ctx.foreignKeys ?? []).filter(
                        (fk) => fk.sourceTable === 'assegnazioni'
                    )
                    const hasDipendenteFk = fks.some(
                        (fk) =>
                            sameExactStrings(fk.sourceColumns, ['dipendente_id']) &&
                            fk.targetTable === 'dipendenti' &&
                            sameExactStrings(fk.targetColumns, ['id']) &&
                            fk.onDelete === 'CASCADE'
                    )
                    const hasProgettoFk = fks.some(
                        (fk) =>
                            sameExactStrings(fk.sourceColumns, ['progetto_id']) &&
                            fk.targetTable === 'progetti' &&
                            sameExactStrings(fk.targetColumns, ['id']) &&
                            fk.onDelete === 'CASCADE'
                    )
                    const hasCompositeKey = schema.constraints.some(
                        (con) =>
                            (con.type === 'PRIMARY KEY' || con.type === 'UNIQUE') &&
                            sameSortedStrings(con.columns, ['dipendente_id', 'progetto_id'])
                    )

                    return hasDipendenteFk && hasProgettoFk && hasCompositeKey
                },
            },
        ],
    },
    {
        id: 'joins-and-fk',
        phase: 3,
        area: 'Relazioni',
        title: 'Unire Dati da più Tabelle (CROSS, INNER, LEFT, RIGHT JOIN)',
        subtitle: 'Prodotto Cartesiano, abbinamento PK/FK riga per riga con archi SVG, righe con NULL e JOIN a catena',
        available: true,
        visualizerMode: 'joins',
        defaultTable: 'dipendenti',
        seedSql: `
      CREATE TABLE sedi (
        id SERIAL PRIMARY KEY,
        citta VARCHAR(60) NOT NULL UNIQUE
      );
      CREATE TABLE dipartimenti (
        id SERIAL PRIMARY KEY,
        nome VARCHAR(60) NOT NULL UNIQUE,
        sede_id INT REFERENCES sedi(id)
      );
      CREATE TABLE dipendenti (
        id SERIAL PRIMARY KEY,
        nome VARCHAR(60) NOT NULL,
        ruolo VARCHAR(60) NOT NULL,
        dipartimento_id INT REFERENCES dipartimenti(id)
      );

      INSERT INTO sedi (citta) VALUES
        ('Milano'),
        ('Roma'),
        ('Cagliari');

      INSERT INTO dipartimenti (nome, sede_id) VALUES
        ('Ingegneria', 1),
        ('Design', 2),
        ('Ricerca', 1);

      INSERT INTO dipendenti (nome, ruolo, dipartimento_id) VALUES
        ('Damiano', 'Backend Dev', 1),
        ('Claudia', 'Tech Lead', 1),
        ('Marco', 'UX Designer', 2),
        ('Gabriella', 'Consulente', NULL);
    `,
        starterQuery: `SELECT
  d.nome AS dipendente,
  d.ruolo,
  dep.nome AS dipartimento
FROM dipendenti d
INNER JOIN dipartimenti dep ON d.dipartimento_id = dep.id;`,
        summary:
            'Una JOIN ricompone i dati separati in più tabelle abbinando le righe secondo una condizione ON (di solito Chiave Esterna = Chiave Primaria): CROSS JOIN combina tutte le coppie (N × M), INNER JOIN tiene solo le coppie abbinate, LEFT e RIGHT JOIN preservano tutte le righe di un lato riempiendo con NULL quelle senza corrispondenza, e le JOIN a catena collegano 3 o più tabelle.',
        challenges: [
            {
                id: 'j1',
                prompt: 'Collega dipendenti e dipartimenti con una INNER JOIN mostrando nome del dipendente e nome del dipartimento. Osserva che Gabriella (senza reparto) e Ricerca (senza dipendenti) restano fuori.',
                hint: 'SELECT d.nome AS dipendente, dep.nome AS dipartimento FROM dipendenti d INNER JOIN dipartimenti dep ON d.dipartimento_id = dep.id;',
                validate: (ctx) => {
                    if (ctx.lastErrorSqlState !== null) return false
                    const ja = ctx.joinAnalysis
                    if (!ja || ja.joins.length !== 1) return false
                    if (ja.joins[0]?.type !== 'INNER') return false
                    const tbls = getJoinedTableSet(ja)
                    if (!tbls.has('dipendenti') || !tbls.has('dipartimenti')) return false
                    if (ctx.rows.length !== 3) return false
                    return (
                        ctx.rows.some((r) => rowContainsAllStrings(r, ['Damiano', 'Ingegneria'])) &&
                        ctx.rows.some((r) => rowContainsAllStrings(r, ['Claudia', 'Ingegneria'])) &&
                        ctx.rows.some((r) => rowContainsAllStrings(r, ['Marco', 'Design']))
                    )
                },
            },
            {
                id: 'j2',
                prompt: 'Mostra tutti i dipendenti con il loro dipartimento usando una LEFT JOIN, così da includere anche Gabriella con dipartimento NULL.',
                hint: 'SELECT d.nome AS dipendente, dep.nome AS dipartimento FROM dipendenti d LEFT JOIN dipartimenti dep ON d.dipartimento_id = dep.id;',
                validate: (ctx) => {
                    if (ctx.lastErrorSqlState !== null) return false
                    const ja = ctx.joinAnalysis
                    if (!ja || ja.joins.length !== 1) return false
                    if (ja.joins[0]?.type !== 'LEFT') return false
                    const tbls = getJoinedTableSet(ja)
                    if (!tbls.has('dipendenti') || !tbls.has('dipartimenti')) return false
                    if (ctx.rows.length !== 4) return false
                    const hasGabriellaNull = ctx.rows.some(
                        (r) =>
                            rowContainsAllStrings(r, ['Gabriella']) &&
                            rowHasNullValue(r) &&
                            !rowContainsAllStrings(r, ['Ingegneria']) &&
                            !rowContainsAllStrings(r, ['Design']) &&
                            !rowContainsAllStrings(r, ['Ricerca'])
                    )
                    return (
                        hasGabriellaNull &&
                        ctx.rows.some((r) => rowContainsAllStrings(r, ['Damiano', 'Ingegneria'])) &&
                        ctx.rows.some((r) => rowContainsAllStrings(r, ['Claudia', 'Ingegneria'])) &&
                        ctx.rows.some((r) => rowContainsAllStrings(r, ['Marco', 'Design']))
                    )
                },
            },
            {
                id: 'j3',
                prompt: 'Usa una RIGHT JOIN tra dipendenti e dipartimenti per includere anche il dipartimento Ricerca, che non ha ancora dipendenti (valore NULL sul dipendente).',
                hint: 'SELECT d.nome AS dipendente, dep.nome AS dipartimento FROM dipendenti d RIGHT JOIN dipartimenti dep ON d.dipartimento_id = dep.id;',
                validate: (ctx) => {
                    if (ctx.lastErrorSqlState !== null) return false
                    const ja = ctx.joinAnalysis
                    if (!ja || ja.joins.length !== 1) return false
                    if (ja.joins[0]?.type !== 'RIGHT') return false
                    const tbls = getJoinedTableSet(ja)
                    if (!tbls.has('dipendenti') || !tbls.has('dipartimenti')) return false
                    if (ctx.rows.length !== 4) return false
                    const hasRicercaNull = ctx.rows.some(
                        (r) =>
                            rowContainsAllStrings(r, ['Ricerca']) &&
                            rowHasNullValue(r) &&
                            !rowContainsAllStrings(r, ['Damiano']) &&
                            !rowContainsAllStrings(r, ['Claudia']) &&
                            !rowContainsAllStrings(r, ['Marco']) &&
                            !rowContainsAllStrings(r, ['Gabriella'])
                    )
                    return (
                        hasRicercaNull &&
                        ctx.rows.some((r) => rowContainsAllStrings(r, ['Damiano', 'Ingegneria'])) &&
                        ctx.rows.some((r) => rowContainsAllStrings(r, ['Claudia', 'Ingegneria'])) &&
                        ctx.rows.some((r) => rowContainsAllStrings(r, ['Marco', 'Design']))
                    )
                },
            },
            {
                id: 'j4',
                prompt: 'Collega 3 tabelle con una JOIN a catena (dipendenti → dipartimenti → sedi) mostrando nome del dipendente, nome del dipartimento e città della sede.',
                hint: 'SELECT d.nome AS dipendente, dep.nome AS dipartimento, s.citta AS sede FROM dipendenti d INNER JOIN dipartimenti dep ON d.dipartimento_id = dep.id INNER JOIN sedi s ON dep.sede_id = s.id;',
                validate: (ctx) => {
                    if (ctx.lastErrorSqlState !== null) return false
                    const ja = ctx.joinAnalysis
                    if (!ja || ja.joins.length < 2) return false
                    const tbls = getJoinedTableSet(ja)
                    if (!tbls.has('dipendenti') || !tbls.has('dipartimenti') || !tbls.has('sedi')) {
                        return false
                    }
                    return (
                        ctx.rows.some((r) =>
                            rowContainsAllStrings(r, ['Damiano', 'Ingegneria', 'Milano'])
                        ) &&
                        ctx.rows.some((r) =>
                            rowContainsAllStrings(r, ['Claudia', 'Ingegneria', 'Milano'])
                        ) &&
                        ctx.rows.some((r) => rowContainsAllStrings(r, ['Marco', 'Design', 'Roma']))
                    )
                },
            },
        ],
    },
    // --- FASE 4: AGGREGAZIONI, SUBQUERY & TRANSAZIONI ---
    {
        id: 'group-by-having',
        phase: 4,
        area: 'Aggregazioni & Transazioni',
        title: 'GROUP BY, HAVING e Aggregazioni',
        subtitle:
            'COUNT, SUM, AVG, MIN, MAX, raggruppamento in bucket, filtro WHERE vs HAVING e ordine reale di esecuzione SQL',
        available: true,
        visualizerMode: 'groupby',
        defaultTable: 'vendite',
        seedSql: `
      CREATE TABLE agenti (
        id SERIAL PRIMARY KEY,
        nome VARCHAR(60) NOT NULL UNIQUE,
        area VARCHAR(40) NOT NULL
      );
      CREATE TABLE vendite (
        id SERIAL PRIMARY KEY,
        agente_id INT NOT NULL REFERENCES agenti(id),
        categoria VARCHAR(60) NOT NULL,
        importo NUMERIC(10, 2) NOT NULL,
        stato VARCHAR(20) NOT NULL,
        codice_promo VARCHAR(30)
      );

      INSERT INTO agenti (nome, area) VALUES
        ('Damiano', 'Nord'),
        ('Claudia', 'Centro'),
        ('Marco', 'Nord'),
        ('Gabriella', 'Sud');

      INSERT INTO vendite (agente_id, categoria, importo, stato, codice_promo) VALUES
        (1, 'Software', 1200.00, 'completato', 'SPRING10'),
        (2, 'Software', 1800.00, 'completato', NULL),
        (3, 'Software', 900.00, 'completato', 'WELCOME'),
        (4, 'Software', 2500.00, 'annullato', NULL),
        (1, 'Hardware', 400.00, 'completato', NULL),
        (4, 'Hardware', 600.00, 'completato', 'PRO20'),
        (2, 'Servizi', 300.00, 'completato', NULL),
        (3, 'Servizi', 500.00, 'annullato', NULL);
    `,
        starterQuery: `SELECT
  categoria,
  COUNT(*) AS num_vendite,
  SUM(importo) AS totale_vendite
FROM vendite
WHERE stato = 'completato'
GROUP BY categoria
HAVING COUNT(*) >= 2
ORDER BY totale_vendite DESC;`,
        summary:
            'Le funzioni di aggregazione (COUNT, SUM, AVG, MIN, MAX) riassumono più righe in un solo valore; GROUP BY divide le righe in cestini (bucket), WHERE filtra singole righe prima dei bucket mentre HAVING filtra interi bucket dopo le aggregazioni, seguendo sempre l’ordine reale di esecuzione SQL (FROM → JOIN → WHERE → GROUP BY → HAVING → SELECT → ORDER BY → LIMIT).',
        challenges: [
            {
                id: 'g1',
                prompt: 'Raggruppa tutte le righe di vendite per categoria mostrando numero di vendite (COUNT) e totale degli importi (SUM), senza alcun filtro WHERE.',
                hint: 'SELECT categoria, COUNT(*) AS num_vendite, SUM(importo) AS totale FROM vendite GROUP BY categoria;',
                validate: (ctx) => {
                    if (ctx.lastErrorSqlState !== null) return false
                    const gb = ctx.groupByAnalysis
                    if (!gb || gb.hasWhere || gb.hasHaving) return false
                    if (!hasGroupByColumnNamed(gb, 'categoria')) return false
                    if (ctx.rows.length !== 3) return false
                    return (
                        ctx.rows.some((r) => rowMatchesLabelAndNumbers(r, 'Software', [4, 6400])) &&
                        ctx.rows.some((r) => rowMatchesLabelAndNumbers(r, 'Hardware', [2, 1000])) &&
                        ctx.rows.some((r) => rowMatchesLabelAndNumbers(r, 'Servizi', [2, 800]))
                    )
                },
            },
            {
                id: 'g2',
                prompt: "Calcola la stessa aggregazione per categoria (COUNT e SUM), ma includendo solo le vendite con stato = 'completato' (WHERE prima di GROUP BY).",
                hint: "SELECT categoria, COUNT(*) AS num_vendite, SUM(importo) AS totale FROM vendite WHERE stato = 'completato' GROUP BY categoria;",
                validate: (ctx) => {
                    if (ctx.lastErrorSqlState !== null) return false
                    const gb = ctx.groupByAnalysis
                    if (!gb || !gb.hasWhere || gb.hasHaving) return false
                    if (!hasGroupByColumnNamed(gb, 'categoria')) return false
                    if (ctx.rows.length !== 3) return false
                    return (
                        ctx.rows.some((r) => rowMatchesLabelAndNumbers(r, 'Software', [3, 3900])) &&
                        ctx.rows.some((r) => rowMatchesLabelAndNumbers(r, 'Hardware', [2, 1000])) &&
                        ctx.rows.some((r) => rowMatchesLabelAndNumbers(r, 'Servizi', [1, 300]))
                    )
                },
            },
            {
                id: 'g3',
                prompt: "Sulle sole vendite 'completato', mostra soltanto le categorie che hanno almeno 2 vendite usando WHERE + GROUP BY + HAVING.",
                hint: "SELECT categoria, COUNT(*) AS num_vendite, SUM(importo) AS totale FROM vendite WHERE stato = 'completato' GROUP BY categoria HAVING COUNT(*) >= 2;",
                validate: (ctx) => {
                    if (ctx.lastErrorSqlState !== null) return false
                    const gb = ctx.groupByAnalysis
                    if (!gb || !gb.hasWhere || !gb.hasHaving) return false
                    if (!hasGroupByColumnNamed(gb, 'categoria')) return false
                    if (ctx.rows.length !== 2) return false
                    return (
                        ctx.rows.some((r) => rowContainsAllStrings(r, ['Software'])) &&
                        ctx.rows.some((r) => rowContainsAllStrings(r, ['Hardware'])) &&
                        !ctx.rows.some((r) => rowContainsAllStrings(r, ['Servizi']))
                    )
                },
            },
            {
                id: 'g4',
                prompt: "Pipeline completa: unisci vendite e agenti (JOIN), filtra stato = 'completato', raggruppa per nome agente calcolando SUM(importo) e AVG(importo), tieni solo chi ha totale >= 1000 e ordina dal totale più alto al più basso.",
                hint: "SELECT a.nome AS agente, SUM(v.importo) AS totale, AVG(v.importo) AS media FROM vendite v INNER JOIN agenti a ON v.agente_id = a.id WHERE v.stato = 'completato' GROUP BY a.nome HAVING SUM(v.importo) >= 1000 ORDER BY totale DESC;",
                validate: (ctx) => {
                    if (ctx.lastErrorSqlState !== null) return false
                    const gb = ctx.groupByAnalysis
                    if (!gb || !gb.hasJoin || !gb.hasWhere || !gb.hasHaving || !gb.hasOrderBy) {
                        return false
                    }
                    if (!hasGroupByColumnNamed(gb, 'nome')) return false
                    const joined = getJoinedTableSet(ctx.joinAnalysis)
                    if (!joined.has('vendite') || !joined.has('agenti')) return false
                    if (ctx.rows.length !== 2) return false
                    const [first, second] = ctx.rows
                    if (!first || !second) return false
                    return (
                        rowMatchesLabelAndNumbers(first, 'Claudia', [2100, 1050]) &&
                        rowMatchesLabelAndNumbers(second, 'Damiano', [1600, 800])
                    )
                },
            },
        ],
    },
    {
        id: 'pipeline-and-transactions',
        phase: 4,
        area: 'Aggregazioni & Transazioni',
        title: 'Sottoquery (Subqueries) e Transazioni ACID',
        subtitle: 'Subquery scalari/IN/derivate e simulatore split-screen BEGIN / FOR UPDATE',
        available: false,
        defaultTable: 'ordini',
        seedSql: '',
        starterQuery: '',
        summary: 'Sottoquery a confronto con le JOIN e gestione dei lock transazionali concorrenti.',
        challenges: [],
    },
    {
        id: 'indexes-fts-jsonb',
        phase: 5,
        area: 'Indici & JSONB',
        title: 'EXPLAIN ANALYZE, Indici B-Tree/GIN e JSONB',
        subtitle: 'Confronto Seq Scan vs Index Scan e Full-Text Search con tsvector',
        available: false,
        defaultTable: 'eventi',
        seedSql: '',
        starterQuery: '',
        summary: 'Analisi dei piani di esecuzione reali su migliaia di righe in PGlite.',
        challenges: [],
    },
]