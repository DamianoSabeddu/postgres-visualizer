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
    | 'DDL & Scrittura'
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
        title: 'Tipi di Dato, Range e Pattern Matching',
        subtitle: 'NUMERIC, TIMESTAMPTZ, BETWEEN, IN e gestione dei NULL',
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

    // --- FASI 2–5: ANTEPRIMA ROADMAP ---
    {
        id: 'ddl-schema-builder',
        phase: 2,
        area: 'DDL & Scrittura',
        title: 'CREATE TABLE, Vincoli e DML (RETURNING)',
        subtitle: 'Costruzione live dello schema, PK/UNIQUE e Upsert atomico',
        available: false,
        defaultTable: 'utenti',
        seedSql: '',
        starterQuery: '',
        summary:
            'Visualizzatore interattivo dello scheletro tabella e diff animato su INSERT, UPDATE e DELETE.',
        challenges: [],
    },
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