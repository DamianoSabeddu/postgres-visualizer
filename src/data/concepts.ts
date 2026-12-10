export interface ConceptChallenge {
    id: string
    prompt: string
    hint: string
}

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
        title: 'Proiezione (SELECT) e Filtro (WHERE)',
        subtitle: 'Come PostgreSQL seleziona colonne e filtra le tuple fisiche',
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
        ('Elena', 'Editor', true);
    `,
        starterQuery: "SELECT nome, ruolo FROM utenti WHERE ruolo = 'User' AND attivo = true;",
        summary:
            'La clausola WHERE scarta le righe che non soddisfano il predicato logico (Restrizione), mentre la SELECT estrae solo gli attributi richiesti (Proiezione).',
        challenges: [
            {
                id: 'c1',
                prompt: "Estrai solo i nomi degli utenti che NON hanno ruolo 'User'.",
                hint: "Usa l'operatore <> oppure != nella clausola WHERE.",
            },
            {
                id: 'c2',
                prompt: 'Trova tutti i campi degli utenti il cui nome contiene la lettera "i" (case-insensitive).',
                hint: "In PostgreSQL usa nome ILIKE '%i%'.",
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
            },
            {
                id: 'p2',
                prompt: "Mostra tutti i prodotti nelle categorie 'Software' o 'Formazione'.",
                hint: "Usa categoria IN ('Software', 'Formazione').",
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
            },
            {
                id: 's2',
                prompt: 'Mostra la seconda pagina di prodotti ordinati dal più costoso al più economico (2 prodotti per pagina).',
                hint: 'SELECT prodotto, prezzo FROM catalogo ORDER BY prezzo DESC LIMIT 2 OFFSET 2;',
            },
            {
                id: 's3',
                prompt: 'Estrai l’elenco delle categorie uniche presenti nel catalogo, ordinate alfabeticamente dalla A alla Z.',
                hint: 'SELECT DISTINCT categoria FROM catalogo ORDER BY categoria ASC;',
            },
        ],
    },

    // --- FASE 2: 3 LEZIONI PROGRESSIVE ---
    {
        id: 'ddl-basics',
        phase: 2,
        area: 'Struttura (DDL) & Dati (DML)',
        title: 'Struttura (DDL): Creare e Modificare Tabelle',
        subtitle: 'CREATE TABLE, tipi di dato base, ALTER TABLE (ADD / DROP) e DROP TABLE',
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
            },
            {
                id: 'ddlb2',
                prompt: 'Rimuovi la colonna "anno" dalla tabella libri.',
                hint: 'ALTER TABLE libri DROP COLUMN anno;',
            },
            {
                id: 'ddlb3',
                prompt: 'Crea una seconda tabella "autori" con id SERIAL PRIMARY KEY, nome TEXT e nazione VARCHAR(40).',
                hint: 'CREATE TABLE autori (id SERIAL PRIMARY KEY, nome TEXT, nazione VARCHAR(40));',
            },
        ],
    },
    {
        id: 'ddl-constraints',
        phase: 2,
        area: 'Struttura (DDL) & Dati (DML)',
        title: 'Vincoli di Integrità (NOT NULL, UNIQUE, CHECK)',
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
            'I vincoli impediscono di salvare dati sporchi o incoerenti: PRIMARY KEY (singola con SERIAL / GENERATED ALWAYS AS IDENTITY o composita su più colonne) identifica ogni riga, NOT NULL vieta valori vuoti, UNIQUE impedisce duplicati, CHECK impone regole personalizzate e DEFAULT assegna un valore automatico.',
        challenges: [
            {
                id: 'con1',
                prompt: 'Prova a inserire uno studente con eta = 10 per violare il vincolo CHECK, poi clicca "Ispeziona nello Schema".',
                hint: "INSERT INTO studenti (email, nome, eta) VALUES ('luca@mail.it', 'Luca', 10);",
            },
            {
                id: 'con2',
                prompt: 'Inserisci uno studente valido (eta = 22) senza passare la colonna "attivo" e osserva il DEFAULT applicato.',
                hint: "INSERT INTO studenti (email, nome, eta) VALUES ('sara@mail.it', 'Sara', 22);",
            },
            {
                id: 'con3',
                prompt: 'Prova a inserire un altro studente con la stessa email per far scattare il vincolo UNIQUE.',
                hint: "INSERT INTO studenti (email, nome, eta) VALUES ('sara@mail.it', 'Marco', 25);",
            },
            {
                id: 'con4',
                prompt: 'Crea una tabella "iscrizioni" con PRIMARY KEY composita su (studente_id, corso_id) e prova a inserire due volte la coppia (1, 101) per vedere il blocco.',
                hint: 'Prima esegui: CREATE TABLE iscrizioni (studente_id INT, corso_id INT, PRIMARY KEY (studente_id, corso_id)); poi esegui due volte: INSERT INTO iscrizioni (studente_id, corso_id) VALUES (1, 101);',
            },
        ],
    },
    {
        id: 'dml-mutations-returning',
        phase: 2,
        area: 'Struttura (DDL) & Dati (DML)',
        title: 'Dati (DML): INSERT, UPDATE, DELETE e RETURNING',
        subtitle: 'Diff visivo delle modifiche, MVCC (ctid) e Upsert con ON CONFLICT',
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
            'I comandi sui Dati — chiamati DML (Data Manipulation Language) — inseriscono, modificano ed eliminano le righe. In PostgreSQL (MVCC) un UPDATE crea una nuova versione fisica della tupla spostandone il ctid; RETURNING restituisce subito le righe modificate.',
        challenges: [
            {
                id: 'dml1',
                prompt: 'Elimina i prodotti esauriti (quantita = 0) restituendo sku e prodotto eliminati.',
                hint: 'DELETE FROM magazzino WHERE quantita = 0 RETURNING sku, prodotto;',
            },
            {
                id: 'dml2',
                prompt: "Esegui un Upsert su 'MON-27' che somma 3 unità alla quantità e aggiorna il prezzo a 329.00 se lo SKU esiste già.",
                hint: "INSERT INTO magazzino (sku, prodotto, quantita, prezzo) VALUES ('MON-27', 'Monitor 27\" 4K', 3, 329.00) ON CONFLICT (sku) DO UPDATE SET quantita = magazzino.quantita + EXCLUDED.quantita, prezzo = EXCLUDED.prezzo RETURNING *;",
            },
            {
                id: 'dml3',
                prompt: 'Prova a impostare quantita = -5 su un prodotto e osserva come il vincolo CHECK blocca la modifica.',
                hint: "UPDATE magazzino SET quantita = -5 WHERE sku = 'MOU-02';",
            },
        ],
    },

    // --- FASI 3–5: ANTEPRIMA ROADMAP ---
    {
        id: 'joins-and-fk',
        phase: 3,
        area: 'Relazioni',
        title: 'Chiavi Estere (1:M, M:N) e JOIN con Archi SVG',
        subtitle: 'INNER vs LEFT vs CROSS JOIN e propagazione ON DELETE CASCADE',
        available: false,
        defaultTable: 'ordini',
        seedSql: '',
        starterQuery: '',
        summary: 'Collegamento visivo tramite curve di Bézier tra chiavi primarie ed esterne.',
        challenges: [],
    },
    {
        id: 'pipeline-and-transactions',
        phase: 4,
        area: 'Aggregazioni & Transazioni',
        title: 'Pipeline GROUP BY / HAVING e Lock Concorrenti',
        subtitle: 'Esecuzione a bucket e simulatore split-screen BEGIN / FOR UPDATE',
        available: false,
        defaultTable: 'ordini',
        seedSql: '',
        starterQuery: '',
        summary: 'Step-by-step dell’ordine reale di esecuzione SQL e gestione dei lock transazionali.',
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