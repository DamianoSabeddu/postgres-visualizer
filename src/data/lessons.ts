export interface AnatomyToken {
    id: string
    code: string
    role: string
    description: string
    color?: 'emerald' | 'sky' | 'amber' | 'purple' | 'rose' | 'slate'
}

export interface SkeletonCol {
    name: string
    type: string
    isPk?: boolean
    ruleBadge?: string
    placeholder?: string
    status?: 'normal' | 'added' | 'dropped' | 'modified'
}

export interface FlowColumn {
    key: string
    label: string
    highlight?: 'normal' | 'selected' | 'dimmed' | 'added'
}

export interface FlowRow {
    id: string
    ctid?: string
    prevCtid?: string
    status: 'normal' | 'matched' | 'dimmed' | 'inserted' | 'updated' | 'deleted'
    cells: Record<string, string>
    changedCells?: Record<string, { before: string; after: string }>
}

export interface GateValue {
    col: string
    val: string
    highlight?: 'normal' | 'ok' | 'error' | 'auto'
}

export type WhiteboardScene =
    | {
        kind: 'empty-db'
        schemaName: string
        message: string
        droppedTableName?: string
    }
    | {
        kind: 'schema-skeleton'
        tableName: string
        columns: SkeletonCol[]
        note?: string
    }
    | {
        kind: 'table-flow'
        tableName: string
        columns: FlowColumn[]
        rows: FlowRow[]
        outputTitle?: string
        outputColumns?: string[]
        outputRows?: Record<string, string>[]
        note?: string
    }
    | {
        kind: 'constraint-gate'
        tableName: string
        incomingValues: GateValue[]
        ruleLabel: string
        verdict: 'pass' | 'block'
        sqlState?: string
        reason: string
        existingColumns: string[]
        existingRows: {
            cells: Record<string, string>
            highlight?: 'normal' | 'conflict' | 'inserted'
        }[]
    }

export interface WhiteboardFrame {
    badge: string
    caption: string
    commandSql?: string
    scene: WhiteboardScene
}

export interface LessonConcept {
    id: string
    label: string
    title: string
    explanation: string
    anatomyTitle: string
    anatomyLines: {
        indent?: number
        tokens: AnatomyToken[]
        suffix?: string
    }[]
    frames: WhiteboardFrame[]
}

export interface LessonSummaryItem {
    command: string
    effect: string
}

export interface LessonContent {
    conceptId: string
    phaseLabel: string
    title: string
    subtitle: string
    concepts: LessonConcept[]
    summaryItems: LessonSummaryItem[]
    goldenRule: string
}

export const LESSONS_BY_CONCEPT_ID: Record<string, LessonContent> = {
    // =========================================================================
    // FASE 1.1 — SELECT & WHERE
    // =========================================================================
    'select-where-basics': {
        conceptId: 'select-where-basics',
        phaseLabel: 'Fase 1 · Fondamenti',
        title: 'Proiezione (SELECT) e Filtro (WHERE)',
        subtitle: 'Capire in quale ordine PostgreSQL legge la tabella, scarta le righe e ritaglia le colonne.',
        concepts: [
            {
                id: 'from',
                label: 'FROM',
                title: '1. FROM — Scegliere la tabella sorgente',
                explanation:
                    'Anche se scriviamo SELECT all’inizio, la prima cosa che PostgreSQL fa è aprire la tabella indicata in FROM e leggerne le righe fisiche.',
                anatomyTitle: 'Anatomia di una lettura completa',
                anatomyLines: [
                    {
                        tokens: [
                            {
                                id: 'sel',
                                code: 'SELECT',
                                role: 'Comando di lettura',
                                description: 'Indica quali colonne vuoi vedere nel risultato finale.',
                                color: 'emerald',
                            },
                            {
                                id: 'star',
                                code: '*',
                                role: 'Tutte le colonne',
                                description: 'L’asterisco estrae ogni colonna presente nella tabella, nell’ordine in cui è stata definita.',
                                color: 'amber',
                            },
                            {
                                id: 'from',
                                code: 'FROM',
                                role: 'Origine dati',
                                description: 'Specifica da quale tabella del database iniziare a leggere le righe.',
                                color: 'sky',
                            },
                            {
                                id: 'tbl',
                                code: 'utenti',
                                role: 'Nome tabella',
                                description: 'La tabella presente nello schema public che contiene le tuple.',
                                color: 'purple',
                            },
                        ],
                        suffix: ';',
                    },
                ],
                frames: [
                    {
                        badge: 'Step 1 · Tabella sul disco',
                        caption: 'La tabella utenti contiene 4 righe (tuple). Ogni riga ha anche un indirizzo fisico interno chiamato ctid.',
                        scene: {
                            kind: 'table-flow',
                            tableName: 'utenti',
                            columns: [
                                { key: 'id', label: 'id' },
                                { key: 'nome', label: 'nome' },
                                { key: 'ruolo', label: 'ruolo' },
                                { key: 'attivo', label: 'attivo' },
                            ],
                            rows: [
                                { id: '1', ctid: '(0,1)', status: 'normal', cells: { id: '1', nome: 'Damiano', ruolo: 'Admin', attivo: 'true' } },
                                { id: '2', ctid: '(0,2)', status: 'normal', cells: { id: '2', nome: 'Mario', ruolo: 'User', attivo: 'true' } },
                                { id: '3', ctid: '(0,3)', status: 'normal', cells: { id: '3', nome: 'Luigi', ruolo: 'User', attivo: 'false' } },
                                { id: '4', ctid: '(0,4)', status: 'normal', cells: { id: '4', nome: 'Elena', ruolo: 'Editor', attivo: 'true' } },
                            ],
                        },
                    },
                    {
                        badge: 'Step 2 · Lettura completa',
                        caption: 'Senza clausola WHERE tutte le 4 righe passano indenni e con * vengono mostrate tutte le colonne.',
                        commandSql: 'SELECT * FROM utenti;',
                        scene: {
                            kind: 'table-flow',
                            tableName: 'utenti',
                            columns: [
                                { key: 'id', label: 'id', highlight: 'selected' },
                                { key: 'nome', label: 'nome', highlight: 'selected' },
                                { key: 'ruolo', label: 'ruolo', highlight: 'selected' },
                                { key: 'attivo', label: 'attivo', highlight: 'selected' },
                            ],
                            rows: [
                                { id: '1', ctid: '(0,1)', status: 'matched', cells: { id: '1', nome: 'Damiano', ruolo: 'Admin', attivo: 'true' } },
                                { id: '2', ctid: '(0,2)', status: 'matched', cells: { id: '2', nome: 'Mario', ruolo: 'User', attivo: 'true' } },
                                { id: '3', ctid: '(0,3)', status: 'matched', cells: { id: '3', nome: 'Luigi', ruolo: 'User', attivo: 'false' } },
                                { id: '4', ctid: '(0,4)', status: 'matched', cells: { id: '4', nome: 'Elena', ruolo: 'Editor', attivo: 'true' } },
                            ],
                        },
                    },
                ],
            },
            {
                id: 'where',
                label: 'WHERE',
                title: '2. WHERE — Filtrare le righe (Restrizione)',
                explanation:
                    'La clausola WHERE valuta una condizione riga per riga: solo le righe per cui la condizione è VERA sopravvivono.',
                anatomyTitle: 'Anatomia di un filtro combinato',
                anatomyLines: [
                    {
                        tokens: [
                            { id: 'sel', code: 'SELECT * FROM utenti', role: 'Sorgente', description: 'Carica le righe dalla tabella utenti.', color: 'slate' },
                        ],
                    },
                    {
                        tokens: [
                            { id: 'wh', code: 'WHERE', role: 'Clausola di filtro', description: 'Attiva il controllo logico su ogni singola riga.', color: 'emerald' },
                            { id: 'c1', code: "ruolo = 'User'", role: 'Prima condizione', description: 'Confronta il valore della colonna ruolo con la stringa User.', color: 'sky' },
                            { id: 'and', code: 'AND', role: 'Operatore logico', description: 'Richiede che entrambe le condizioni siano vere contemporaneamente.', color: 'amber' },
                            { id: 'c2', code: 'attivo = true', role: 'Seconda condizione', description: 'Tiene solo gli account attualmente attivi.', color: 'purple' },
                        ],
                        suffix: ';',
                    },
                ],
                frames: [
                    {
                        badge: 'Step 1 · Filtro singolo',
                        caption: "Con ruolo = 'User' vengono scartati Damiano (Admin) ed Elena (Editor). Restano 2 righe.",
                        commandSql: "SELECT * FROM utenti WHERE ruolo = 'User';",
                        scene: {
                            kind: 'table-flow',
                            tableName: 'utenti',
                            columns: [
                                { key: 'id', label: 'id' },
                                { key: 'nome', label: 'nome' },
                                { key: 'ruolo', label: 'ruolo', highlight: 'selected' },
                                { key: 'attivo', label: 'attivo' },
                            ],
                            rows: [
                                { id: '1', ctid: '(0,1)', status: 'dimmed', cells: { id: '1', nome: 'Damiano', ruolo: 'Admin', attivo: 'true' } },
                                { id: '2', ctid: '(0,2)', status: 'matched', cells: { id: '2', nome: 'Mario', ruolo: 'User', attivo: 'true' } },
                                { id: '3', ctid: '(0,3)', status: 'matched', cells: { id: '3', nome: 'Luigi', ruolo: 'User', attivo: 'false' } },
                                { id: '4', ctid: '(0,4)', status: 'dimmed', cells: { id: '4', nome: 'Elena', ruolo: 'Editor', attivo: 'true' } },
                            ],
                        },
                    },
                    {
                        badge: 'Step 2 · Filtro con AND',
                        caption: 'Aggiungendo AND attivo = true viene scartato anche Luigi (attivo = false). Resta solo Mario.',
                        commandSql: "SELECT * FROM utenti WHERE ruolo = 'User' AND attivo = true;",
                        scene: {
                            kind: 'table-flow',
                            tableName: 'utenti',
                            columns: [
                                { key: 'id', label: 'id' },
                                { key: 'nome', label: 'nome' },
                                { key: 'ruolo', label: 'ruolo', highlight: 'selected' },
                                { key: 'attivo', label: 'attivo', highlight: 'selected' },
                            ],
                            rows: [
                                { id: '1', ctid: '(0,1)', status: 'dimmed', cells: { id: '1', nome: 'Damiano', ruolo: 'Admin', attivo: 'true' } },
                                { id: '2', ctid: '(0,2)', status: 'matched', cells: { id: '2', nome: 'Mario', ruolo: 'User', attivo: 'true' } },
                                { id: '3', ctid: '(0,3)', status: 'dimmed', cells: { id: '3', nome: 'Luigi', ruolo: 'User', attivo: 'false' } },
                                { id: '4', ctid: '(0,4)', status: 'dimmed', cells: { id: '4', nome: 'Elena', ruolo: 'Editor', attivo: 'true' } },
                            ],
                        },
                    },
                ],
            },
            {
                id: 'select',
                label: 'SELECT',
                title: '3. SELECT — Ritagliare le colonne (Proiezione)',
                explanation:
                    'Dopo aver filtrato le righe con WHERE, la SELECT sceglie solo le colonne che ti servono: puoi filtrare su una colonna (es. attivo) senza nemmeno mostrarla nel risultato.',
                anatomyTitle: 'Anatomia della proiezione',
                anatomyLines: [
                    {
                        tokens: [
                            { id: 'sel', code: 'SELECT', role: 'Proiezione', description: 'Ritaglia verticalmente solo gli attributi elencati.', color: 'emerald' },
                            { id: 'cols', code: 'nome, ruolo', role: 'Colonne scelte', description: 'Solo queste 2 colonne compariranno nella tabella finale.', color: 'amber' },
                            { id: 'from', code: 'FROM utenti', role: 'Tabella sorgente', description: 'Legge dalla tabella utenti.', color: 'sky' },
                            { id: 'wh', code: 'WHERE attivo = true', role: 'Filtro', description: 'Usa attivo per filtrare, anche se non appare nella SELECT.', color: 'purple' },
                        ],
                        suffix: ';',
                    },
                ],
                frames: [
                    {
                        badge: 'Step 1 · Selezione righe + colonne',
                        caption: 'WHERE tiene le 3 righe attive; SELECT evidenzia solo le colonne nome e ruolo.',
                        commandSql: 'SELECT nome, ruolo FROM utenti WHERE attivo = true;',
                        scene: {
                            kind: 'table-flow',
                            tableName: 'utenti',
                            columns: [
                                { key: 'id', label: 'id', highlight: 'dimmed' },
                                { key: 'nome', label: 'nome', highlight: 'selected' },
                                { key: 'ruolo', label: 'ruolo', highlight: 'selected' },
                                { key: 'attivo', label: 'attivo', highlight: 'dimmed' },
                            ],
                            rows: [
                                { id: '1', ctid: '(0,1)', status: 'matched', cells: { id: '1', nome: 'Damiano', ruolo: 'Admin', attivo: 'true' } },
                                { id: '2', ctid: '(0,2)', status: 'matched', cells: { id: '2', nome: 'Mario', ruolo: 'User', attivo: 'true' } },
                                { id: '3', ctid: '(0,3)', status: 'dimmed', cells: { id: '3', nome: 'Luigi', ruolo: 'User', attivo: 'false' } },
                                { id: '4', ctid: '(0,4)', status: 'matched', cells: { id: '4', nome: 'Elena', ruolo: 'Editor', attivo: 'true' } },
                            ],
                        },
                    },
                    {
                        badge: 'Step 2 · Risultato finale',
                        caption: 'Il risultato restituito contiene solo l’incrocio tra le righe filtrate e le colonne proiettate.',
                        commandSql: 'SELECT nome, ruolo FROM utenti WHERE attivo = true;',
                        scene: {
                            kind: 'table-flow',
                            tableName: 'utenti',
                            columns: [
                                { key: 'id', label: 'id', highlight: 'dimmed' },
                                { key: 'nome', label: 'nome', highlight: 'selected' },
                                { key: 'ruolo', label: 'ruolo', highlight: 'selected' },
                                { key: 'attivo', label: 'attivo', highlight: 'dimmed' },
                            ],
                            rows: [
                                { id: '1', ctid: '(0,1)', status: 'matched', cells: { id: '1', nome: 'Damiano', ruolo: 'Admin', attivo: 'true' } },
                                { id: '2', ctid: '(0,2)', status: 'matched', cells: { id: '2', nome: 'Mario', ruolo: 'User', attivo: 'true' } },
                                { id: '3', ctid: '(0,3)', status: 'dimmed', cells: { id: '3', nome: 'Luigi', ruolo: 'User', attivo: 'false' } },
                                { id: '4', ctid: '(0,4)', status: 'matched', cells: { id: '4', nome: 'Elena', ruolo: 'Editor', attivo: 'true' } },
                            ],
                            outputTitle: 'Risultato Proiezione (3 righe)',
                            outputColumns: ['nome', 'ruolo'],
                            outputRows: [
                                { nome: 'Damiano', ruolo: 'Admin' },
                                { nome: 'Mario', ruolo: 'User' },
                                { nome: 'Elena', ruolo: 'Editor' },
                            ],
                        },
                    },
                ],
            },
        ],
        summaryItems: [
            { command: 'FROM tabella', effect: 'Apre la tabella sorgente e legge le tuple.' },
            { command: 'WHERE condizione', effect: 'Filtra le righe tenendo solo quelle che risultano VERE.' },
            { command: 'SELECT col1, col2', effect: 'Ritaglia solo le colonne desiderate nel risultato finale.' },
        ],
        goldenRule:
            'PostgreSQL esegue sempre prima FROM, poi filtra le righe con WHERE e solo alla fine ritaglia le colonne della SELECT.',
    },

    // =========================================================================
    // FASE 1.2 — FILTRI AVANZATI (BETWEEN, IN, ILIKE & NULL)
    // =========================================================================
    'data-types-ranges': {
        conceptId: 'data-types-ranges',
        phaseLabel: 'Fase 1 · Fondamenti',
        title: 'Filtri Avanzati (BETWEEN, IN, ILIKE e NULL)',
        subtitle: 'Filtrare intervalli numerici, liste di valori, testo case-insensitive e valori mancanti.',
        concepts: [
            {
                id: 'between-in',
                label: 'BETWEEN & IN',
                title: '1. BETWEEN e IN — Intervalli e Liste',
                explanation:
                    'Invece di scrivere tante condizioni con AND o OR, BETWEEN verifica un intervallo (estremi inclusi) e IN controlla se il valore appartiene a una lista.',
                anatomyTitle: 'Anatomia di BETWEEN e IN',
                anatomyLines: [
                    {
                        tokens: [
                            { id: 'sel', code: 'SELECT nome, prezzo FROM prodotti', role: 'Proiezione', description: 'Mostra nome e prezzo dei prodotti filtrati.', color: 'slate' },
                        ],
                    },
                    {
                        tokens: [
                            { id: 'wh', code: 'WHERE', role: 'Filtro', description: 'Inizia la condizione.', color: 'emerald' },
                            { id: 'btw', code: 'prezzo BETWEEN 50 AND 150', role: 'Intervallo inclusivo', description: 'Equivale a prezzo >= 50 AND prezzo <= 150.', color: 'sky' },
                            { id: 'and', code: 'AND', role: 'Combinatore', description: 'Entrambe le regole devono valere.', color: 'amber' },
                            { id: 'in', code: "categoria IN ('Hardware', 'Software')", role: 'Lista di valori', description: 'Più leggibile di tante condizioni OR consecutive.', color: 'purple' },
                        ],
                        suffix: ';',
                    },
                ],
                frames: [
                    {
                        badge: 'Step 1 · Intervallo BETWEEN',
                        caption: 'prezzo BETWEEN 50 AND 150 esclude il Monitor (349.00) e il Corso (45.00). Restano 3 prodotti.',
                        commandSql: 'SELECT nome, prezzo FROM prodotti WHERE prezzo BETWEEN 50 AND 150;',
                        scene: {
                            kind: 'table-flow',
                            tableName: 'prodotti',
                            columns: [
                                { key: 'nome', label: 'nome', highlight: 'selected' },
                                { key: 'categoria', label: 'categoria' },
                                { key: 'prezzo', label: 'prezzo', highlight: 'selected' },
                                { key: 'sconto', label: 'sconto' },
                            ],
                            rows: [
                                { id: '1', status: 'matched', cells: { nome: 'Tastiera Meccanica', categoria: 'Hardware', prezzo: '129.90', sconto: '10.00' } },
                                { id: '2', status: 'dimmed', cells: { nome: 'Monitor 27" 4K', categoria: 'Hardware', prezzo: '349.00', sconto: 'NULL' } },
                                { id: '3', status: 'matched', cells: { nome: 'Licenza IDE Pro', categoria: 'Software', prezzo: '89.00', sconto: '15.00' } },
                                { id: '4', status: 'matched', cells: { nome: 'Mouse Ergonomico', categoria: 'Hardware', prezzo: '59.50', sconto: 'NULL' } },
                                { id: '5', status: 'dimmed', cells: { nome: 'Corso SQL Avanzato', categoria: 'Formazione', prezzo: '45.00', sconto: '5.00' } },
                            ],
                        },
                    },
                    {
                        badge: 'Step 2 · Lista IN (...)',
                        caption: "categoria IN ('Software', 'Formazione') seleziona in modo pulito più categorie alla volta.",
                        commandSql: "SELECT nome, categoria FROM prodotti WHERE categoria IN ('Software', 'Formazione');",
                        scene: {
                            kind: 'table-flow',
                            tableName: 'prodotti',
                            columns: [
                                { key: 'nome', label: 'nome', highlight: 'selected' },
                                { key: 'categoria', label: 'categoria', highlight: 'selected' },
                                { key: 'prezzo', label: 'prezzo' },
                            ],
                            rows: [
                                { id: '1', status: 'dimmed', cells: { nome: 'Tastiera Meccanica', categoria: 'Hardware', prezzo: '129.90' } },
                                { id: '2', status: 'dimmed', cells: { nome: 'Monitor 27" 4K', categoria: 'Hardware', prezzo: '349.00' } },
                                { id: '3', status: 'matched', cells: { nome: 'Licenza IDE Pro', categoria: 'Software', prezzo: '89.00' } },
                                { id: '4', status: 'dimmed', cells: { nome: 'Mouse Ergonomico', categoria: 'Hardware', prezzo: '59.50' } },
                                { id: '5', status: 'matched', cells: { nome: 'Corso SQL Avanzato', categoria: 'Formazione', prezzo: '45.00' } },
                            ],
                        },
                    },
                ],
            },
            {
                id: 'ilike',
                label: 'ILIKE',
                title: '2. ILIKE — Cercare testo ignorando maiuscole',
                explanation:
                    'In PostgreSQL, LIKE distingue tra maiuscole e minuscole, mentre ILIKE (Insensitive LIKE) le ignora. Il simbolo % sostituisce qualsiasi sequenza di caratteri.',
                anatomyTitle: 'Anatomia del pattern matching',
                anatomyLines: [
                    {
                        tokens: [
                            { id: 'sel', code: 'SELECT nome FROM prodotti WHERE', role: 'Filtro', description: 'Applica la ricerca testuale sulla colonna nome.', color: 'slate' },
                            { id: 'col', code: 'nome', role: 'Colonna testo', description: 'Campo VARCHAR o TEXT su cui cercare.', color: 'sky' },
                            { id: 'op', code: 'ILIKE', role: 'Operatore Postgres', description: 'Cerca il testo ignorando differenze tra maiuscole e minuscole.', color: 'emerald' },
                            { id: 'pat', code: "'%pro%'", role: 'Pattern con %', description: 'Trova "pro" ovunque nella stringa: inizio, centro o fine.', color: 'amber' },
                        ],
                        suffix: ';',
                    },
                ],
                frames: [
                    {
                        badge: 'Step 1 · LIKE (sensibile alle maiuscole)',
                        caption: "LIKE '%pro%' non trova nulla perché in 'Licenza IDE Pro' la P è maiuscola.",
                        commandSql: "SELECT nome FROM prodotti WHERE nome LIKE '%pro%';",
                        scene: {
                            kind: 'table-flow',
                            tableName: 'prodotti',
                            columns: [
                                { key: 'nome', label: 'nome', highlight: 'selected' },
                                { key: 'categoria', label: 'categoria' },
                            ],
                            rows: [
                                { id: '1', status: 'dimmed', cells: { nome: 'Tastiera Meccanica', categoria: 'Hardware' } },
                                { id: '2', status: 'dimmed', cells: { nome: 'Licenza IDE Pro', categoria: 'Software' } },
                                { id: '3', status: 'dimmed', cells: { nome: 'Corso SQL Avanzato', categoria: 'Formazione' } },
                            ],
                            note: '0 righe trovate: "Pro" ≠ "pro" con LIKE standard.',
                        },
                    },
                    {
                        badge: 'Step 2 · ILIKE (case-insensitive)',
                        caption: "Con ILIKE '%pro%' PostgreSQL ignora le maiuscole e trova subito 'Licenza IDE Pro'.",
                        commandSql: "SELECT nome FROM prodotti WHERE nome ILIKE '%pro%';",
                        scene: {
                            kind: 'table-flow',
                            tableName: 'prodotti',
                            columns: [
                                { key: 'nome', label: 'nome', highlight: 'selected' },
                                { key: 'categoria', label: 'categoria' },
                            ],
                            rows: [
                                { id: '1', status: 'dimmed', cells: { nome: 'Tastiera Meccanica', categoria: 'Hardware' } },
                                { id: '2', status: 'matched', cells: { nome: 'Licenza IDE Pro', categoria: 'Software' } },
                                { id: '3', status: 'dimmed', cells: { nome: 'Corso SQL Avanzato', categoria: 'Formazione' } },
                            ],
                        },
                    },
                ],
            },
            {
                id: 'null',
                label: 'IS NULL',
                title: '3. IS NULL / IS NOT NULL — Gestire i valori mancanti',
                explanation:
                    'NULL non significa zero e non è una stringa vuota: significa "valore sconosciuto". Per questo in SQL scrivere sconto = NULL restituisce sempre 0 righe.',
                anatomyTitle: 'Anatomia del controllo su NULL',
                anatomyLines: [
                    {
                        tokens: [
                            { id: 'sel', code: 'SELECT nome, sconto FROM prodotti WHERE', role: 'Filtro', description: 'Controlla quali prodotti non hanno sconto.', color: 'slate' },
                            { id: 'col', code: 'sconto', role: 'Colonna nullable', description: 'Colonna che ammette valori mancanti (NULL).', color: 'sky' },
                            { id: 'op', code: 'IS NULL', role: 'Operatore corretto', description: 'Unico modo valido per verificare se un valore manca (o IS NOT NULL se presente).', color: 'emerald' },
                        ],
                        suffix: ';',
                    },
                ],
                frames: [
                    {
                        badge: 'Step 1 · L’errore classico (= NULL)',
                        caption: 'Scrivere sconto = NULL non genera errore, ma non trova mai nulla: sconosciuto = sconosciuto non è VERO.',
                        commandSql: 'SELECT nome, sconto FROM prodotti WHERE sconto = NULL;',
                        scene: {
                            kind: 'table-flow',
                            tableName: 'prodotti',
                            columns: [
                                { key: 'nome', label: 'nome' },
                                { key: 'sconto', label: 'sconto', highlight: 'selected' },
                            ],
                            rows: [
                                { id: '1', status: 'dimmed', cells: { nome: 'Tastiera Meccanica', sconto: '10.00' } },
                                { id: '2', status: 'dimmed', cells: { nome: 'Monitor 27" 4K', sconto: 'NULL' } },
                                { id: '3', status: 'dimmed', cells: { nome: 'Mouse Ergonomico', sconto: 'NULL' } },
                            ],
                            note: '0 righe restituite! Mai usare = NULL o <> NULL.',
                        },
                    },
                    {
                        badge: 'Step 2 · Il modo corretto (IS NULL)',
                        caption: 'Usando IS NULL PostgreSQL seleziona esattamente i prodotti privi di sconto.',
                        commandSql: 'SELECT nome, sconto FROM prodotti WHERE sconto IS NULL;',
                        scene: {
                            kind: 'table-flow',
                            tableName: 'prodotti',
                            columns: [
                                { key: 'nome', label: 'nome', highlight: 'selected' },
                                { key: 'sconto', label: 'sconto', highlight: 'selected' },
                            ],
                            rows: [
                                { id: '1', status: 'dimmed', cells: { nome: 'Tastiera Meccanica', sconto: '10.00' } },
                                { id: '2', status: 'matched', cells: { nome: 'Monitor 27" 4K', sconto: 'NULL' } },
                                { id: '3', status: 'matched', cells: { nome: 'Mouse Ergonomico', sconto: 'NULL' } },
                            ],
                        },
                    },
                ],
            },
        ],
        summaryItems: [
            { command: 'col BETWEEN a AND b', effect: 'Filtra un intervallo numerico o di date, estremi inclusi.' },
            { command: "col IN ('A', 'B')", effect: 'Verifica se il valore appartiene a una lista.' },
            { command: "col ILIKE '%testo%'", effect: 'Ricerca testuale case-insensitive tipica di PostgreSQL.' },
            { command: 'col IS NULL / IS NOT NULL', effect: 'Controlla l’assenza o la presenza di un valore.' },
        ],
        goldenRule:
            'NULL rappresenta un valore sconosciuto: confrontalo sempre con IS NULL o IS NOT NULL, mai con = o <>.',
    },

    // =========================================================================
    // FASE 2.1 — STRUTTURA (DDL): CREATE, ALTER, DROP
    // =========================================================================
    'ddl-basics': {
        conceptId: 'ddl-basics',
        phaseLabel: 'Fase 2 · Struttura (DDL) & Dati (DML)',
        title: 'Struttura (DDL): Creare e Modificare Tabelle',
        subtitle: 'Impara i comandi di Struttura (DDL — Data Definition Language) per progettare lo scheletro del database: scegliere i tipi di dato, creare una tabella, aggiungere o rimuovere colonne ed eliminarla.',
        concepts: [
            {
                id: 'data-types',
                label: 'Tipi di Dato',
                title: '1. Tipi di Dato — Scegliere il contenitore giusto',
                explanation:
                    'Prima di creare una tabella, a ogni colonna va assegnato un tipo di dato: indica a PostgreSQL quali valori sono ammessi e con quale precisione salvarli. I 5 tipi essenziali sono INT, NUMERIC(p,s), VARCHAR(n) / TEXT, BOOLEAN e TIMESTAMPTZ.',
                anatomyTitle: 'Anatomia dei 5 Tipi di Dato essenziali',
                anatomyLines: [
                    {
                        tokens: [
                            { id: 'dt-cmd', code: 'CREATE TABLE articoli', role: 'Definizione tabella', description: 'Ogni colonna dichiara nome + tipo di dato rigido.', color: 'emerald' },
                        ],
                        suffix: ' (',
                    },
                    {
                        indent: 1,
                        tokens: [
                            { id: 'dt-qta', code: 'quantita', role: 'Colonna numerica', description: 'Numero di pezzi in magazzino.', color: 'slate' },
                            { id: 'dt-int', code: 'INT', role: 'Numero intero', description: 'Numeri interi senza decimali (es. 0, 12, 2026). Occupa 4 byte.', color: 'sky' },
                        ],
                        suffix: ',',
                    },
                    {
                        indent: 1,
                        tokens: [
                            { id: 'dt-prz', code: 'prezzo', role: 'Colonna importo', description: 'Prezzo unitario con centesimi esatti.', color: 'slate' },
                            { id: 'dt-num', code: 'NUMERIC(10, 2)', role: 'Decimale esatto', description: 'Fino a 10 cifre totali di cui 2 decimali. Usalo sempre per prezzi e soldi (mai float) per evitare errori di arrotondamento.', color: 'amber' },
                        ],
                        suffix: ',',
                    },
                    {
                        indent: 1,
                        tokens: [
                            { id: 'dt-cod', code: 'codice', role: 'Testo limitato', description: 'Codice breve a lunghezza controllata.', color: 'slate' },
                            { id: 'dt-vc', code: 'VARCHAR(10)', role: 'Testo max n caratteri', description: 'Impone un limite massimo di 10 caratteri. In PostgreSQL ha le stesse prestazioni di TEXT.', color: 'purple' },
                            { id: 'dt-note', code: 'note TEXT', role: 'Testo senza limite', description: 'Stringa di lunghezza arbitraria: in PostgreSQL è la scelta predefinita quando non serve un tetto massimo.', color: 'purple' },
                        ],
                        suffix: ',',
                    },
                    {
                        indent: 1,
                        tokens: [
                            { id: 'dt-disp', code: 'disponibile', role: 'Stato binario', description: 'Indica se il prodotto è acquistabile.', color: 'slate' },
                            { id: 'dt-bool', code: 'BOOLEAN', role: 'Vero / Falso', description: 'Accetta solo true, false (oppure NULL se non è NOT NULL).', color: 'emerald' },
                        ],
                        suffix: ',',
                    },
                    {
                        indent: 1,
                        tokens: [
                            { id: 'dt-ts-col', code: 'creato_il', role: 'Data e ora', description: 'Istante di creazione del record.', color: 'slate' },
                            { id: 'dt-ts', code: 'TIMESTAMPTZ', role: 'Timestamp con fuso orario', description: 'Salva data e ora in UTC convertendole automaticamente nel fuso del client: sempre preferibile a TIMESTAMP.', color: 'sky' },
                        ],
                    },
                    { tokens: [], suffix: ');' },
                ],
                frames: [
                    {
                        badge: 'Step 1 · Mappa dei 5 tipi essenziali',
                        caption: 'Ogni colonna accetta solo valori del proprio tipo: NUMERIC(10,2) garantisce precisione sui prezzi, VARCHAR(10) impone un tetto di 10 caratteri mentre TEXT è libero, e TIMESTAMPTZ salva sempre il fuso orario.',
                        commandSql: 'CREATE TABLE articoli (quantita INT, prezzo NUMERIC(10,2), codice VARCHAR(10), note TEXT, disponibile BOOLEAN, creato_il TIMESTAMPTZ);',
                        scene: {
                            kind: 'schema-skeleton',
                            tableName: 'articoli',
                            columns: [
                                { name: 'quantita', type: 'INT', placeholder: '42', status: 'added' },
                                { name: 'prezzo', type: 'NUMERIC(10,2)', placeholder: '19.90', status: 'added' },
                                { name: 'codice', type: 'VARCHAR(10)', placeholder: "'SKU-01' (max 10)", status: 'added' },
                                { name: 'note', type: 'TEXT', placeholder: "'Testo libero…'", status: 'added' },
                                { name: 'disponibile', type: 'BOOLEAN', placeholder: 'true / false', status: 'added' },
                                { name: 'creato_il', type: 'TIMESTAMPTZ', placeholder: '2026-03-15 10:30+01', status: 'added' },
                            ],
                        },
                    },
                    {
                        badge: 'Step 2 · Controllo del tipo in ingresso',
                        caption: 'I tipi di dato sono la prima linea di difesa: se provi a scrivere testo in una colonna INT, PostgreSQL rifiuta subito la query senza toccare la tabella.',
                        commandSql: "INSERT INTO articoli (quantita, prezzo, codice, disponibile) VALUES ('dodici', 19.90, 'SKU-01', true);",
                        scene: {
                            kind: 'constraint-gate',
                            tableName: 'articoli',
                            incomingValues: [
                                { col: 'quantita', val: "'dodici'", highlight: 'error' },
                                { col: 'prezzo', val: '19.90', highlight: 'ok' },
                                { col: 'codice', val: 'SKU-01', highlight: 'ok' },
                                { col: 'disponibile', val: 'true', highlight: 'ok' },
                            ],
                            ruleLabel: 'TIPO INT (quantita)',
                            verdict: 'block',
                            sqlState: '22P02',
                            reason: 'Sintassi non valida per il tipo integer: "dodici" è testo, non un numero intero.',
                            existingColumns: ['quantita', 'prezzo', 'codice', 'disponibile'],
                            existingRows: [],
                        },
                    },
                    {
                        badge: 'Step 3 · Valori compatibili e salvataggio',
                        caption: 'Quando ogni valore combacia con il tipo della colonna (incluso NOW() per TIMESTAMPTZ), la riga entra pulita. Ricorda: in Postgres VARCHAR(n) e TEXT hanno le stesse prestazioni.',
                        commandSql: "INSERT INTO articoli (quantita, prezzo, codice, note, disponibile, creato_il) VALUES (12, 19.90, 'SKU-01', 'Edizione 2026', true, NOW());",
                        scene: {
                            kind: 'constraint-gate',
                            tableName: 'articoli',
                            incomingValues: [
                                { col: 'quantita', val: '12', highlight: 'ok' },
                                { col: 'prezzo', val: '19.90', highlight: 'ok' },
                                { col: 'codice', val: 'SKU-01', highlight: 'ok' },
                                { col: 'note', val: 'Edizione 2026', highlight: 'ok' },
                                { col: 'disponibile', val: 'true', highlight: 'ok' },
                                { col: 'creato_il', val: 'NOW() (auto)', highlight: 'auto' },
                            ],
                            ruleLabel: 'Controllo Tipi Superato',
                            verdict: 'pass',
                            reason: 'Tutti i valori rispettano il tipo dichiarato: la riga viene salvata con precisione esatta.',
                            existingColumns: ['quantita', 'prezzo', 'codice', 'disponibile', 'creato_il'],
                            existingRows: [
                                {
                                    cells: { quantita: '12', prezzo: '19.90', codice: 'SKU-01', disponibile: 'true', creato_il: '2026-03-15 10:30+01' },
                                    highlight: 'inserted',
                                },
                            ],
                        },
                    },
                ],
            },
            {
                id: 'create',
                label: 'CREATE TABLE',
                title: '2. CREATE TABLE — Costruire lo scheletro',
                explanation:
                    'Prima di inserire qualsiasi dato, devi definire la forma del contenitore: il nome della tabella, il nome di ogni colonna e il tipo di dato che può ospitare.',
                anatomyTitle: 'Anatomia di un CREATE TABLE',
                anatomyLines: [
                    {
                        tokens: [
                            { id: 'cmd', code: 'CREATE TABLE', role: 'Comando di Struttura (DDL)', description: 'Comando DDL (Data Definition Language): crea una nuova tabella vuota nello schema del database.', color: 'emerald' },
                            { id: 'tbl', code: 'libri', role: 'Nome tabella', description: 'Identificativo univoco della tabella (per convenzione minuscolo e plurale).', color: 'purple' },
                        ],
                        suffix: ' (',
                    },
                    {
                        indent: 1,
                        tokens: [
                            { id: 'id', code: 'id', role: 'Colonna chiave', description: 'Identificativo numerico di ogni riga.', color: 'slate' },
                            { id: 'ser', code: 'SERIAL PRIMARY KEY', role: 'Auto-incremento + Chiave', description: 'Genera automaticamente 1, 2, 3... e garantisce che ogni libro sia unico.', color: 'amber' },
                        ],
                        suffix: ',',
                    },
                    {
                        indent: 1,
                        tokens: [
                            { id: 'tit', code: 'titolo', role: 'Colonna testo', description: 'Nome dell’attributo.', color: 'slate' },
                            { id: 'v100', code: 'VARCHAR(100)', role: 'Testo fino a 100 caratteri', description: 'Stringa a lunghezza variabile con tetto massimo di 100 caratteri.', color: 'sky' },
                        ],
                        suffix: ',',
                    },
                    {
                        indent: 1,
                        tokens: [
                            { id: 'aut', code: 'autore VARCHAR(60)', role: 'Seconda colonna testo', description: 'Stringa fino a 60 caratteri.', color: 'sky' },
                        ],
                        suffix: ',',
                    },
                    {
                        indent: 1,
                        tokens: [
                            { id: 'ann', code: 'anno', role: 'Colonna numerica', description: 'Anno di pubblicazione.', color: 'slate' },
                            { id: 'int', code: 'INT', role: 'Numero intero', description: 'Accetta solo numeri interi (es. 2008, 2024), niente testo.', color: 'sky' },
                        ],
                    },
                    { tokens: [], suffix: ');' },
                ],
                frames: [
                    {
                        badge: 'Step 1 · Database vuoto',
                        caption: 'All’inizio lo schema public non contiene alcuna tabella.',
                        scene: {
                            kind: 'empty-db',
                            schemaName: 'public',
                            message: '0 tabelle presenti — pronto per ricevere il primo CREATE TABLE.',
                        },
                    },
                    {
                        badge: 'Step 2 · Nasce lo scheletro',
                        caption: 'CREATE TABLE disegna le 4 colonne con i rispettivi tipi di dato. La tabella esiste, ma ha ancora 0 righe.',
                        commandSql: 'CREATE TABLE libri (id SERIAL PRIMARY KEY, titolo VARCHAR(100), autore VARCHAR(60), anno INT);',
                        scene: {
                            kind: 'schema-skeleton',
                            tableName: 'libri',
                            columns: [
                                { name: 'id', type: 'INT', isPk: true, placeholder: 'Auto 1, 2…', status: 'added' },
                                { name: 'titolo', type: 'VARCHAR(100)', placeholder: 'testo…', status: 'added' },
                                { name: 'autore', type: 'VARCHAR(60)', placeholder: 'testo…', status: 'added' },
                                { name: 'anno', type: 'INT', placeholder: 'numero…', status: 'added' },
                            ],
                        },
                    },
                    {
                        badge: 'Step 3 · Entrano i primi dati',
                        caption: 'Ora lo scheletro può ospitare righe reali: ogni valore finisce nella propria colonna e id si incrementa da solo.',
                        commandSql: "INSERT INTO libri (titolo, autore, anno) VALUES ('Clean Code', 'R. Martin', 2008), ('DDIA', 'M. Kleppmann', 2017);",
                        scene: {
                            kind: 'table-flow',
                            tableName: 'libri',
                            columns: [
                                { key: 'id', label: 'id' },
                                { key: 'titolo', label: 'titolo' },
                                { key: 'autore', label: 'autore' },
                                { key: 'anno', label: 'anno' },
                            ],
                            rows: [
                                { id: '1', status: 'inserted', cells: { id: '1', titolo: 'Clean Code', autore: 'R. Martin', anno: '2008' } },
                                { id: '2', status: 'inserted', cells: { id: '2', titolo: 'DDIA', autore: 'M. Kleppmann', anno: '2017' } },
                            ],
                        },
                    },
                ],
            },
            {
                id: 'add-col',
                label: 'ADD COLUMN',
                title: '3. ALTER TABLE ADD COLUMN — Aggiungere una colonna',
                explanation:
                    'Se un progetto evolve e serve un nuovo campo su una tabella già creata, non si rilancia CREATE TABLE: si modifica lo schema vivo con ALTER TABLE.',
                anatomyTitle: 'Anatomia di ADD COLUMN',
                anatomyLines: [
                    {
                        tokens: [
                            { id: 'alt', code: 'ALTER TABLE', role: 'Comando di modifica', description: 'Apre la struttura di una tabella già esistente senza cancellarne i dati.', color: 'emerald' },
                            { id: 'tbl', code: 'libri', role: 'Tabella bersaglio', description: 'La tabella che vogliamo aggiornare.', color: 'purple' },
                            { id: 'add', code: 'ADD COLUMN', role: 'Azione', description: 'Appende una nuova colonna in coda allo scheletro.', color: 'amber' },
                            { id: 'col', code: 'pagine INT', role: 'Nome + Tipo', description: 'Definisce il nome della nuova colonna e il tipo di dato ammesso.', color: 'sky' },
                        ],
                        suffix: ';',
                    },
                ],
                frames: [
                    {
                        badge: 'Step 1 · Struttura prima della modifica',
                        caption: 'La tabella libri ha 4 colonne e 2 righe già salvate.',
                        scene: {
                            kind: 'schema-skeleton',
                            tableName: 'libri',
                            columns: [
                                { name: 'id', type: 'INT', isPk: true, placeholder: '1, 2' },
                                { name: 'titolo', type: 'VARCHAR(100)', placeholder: 'Clean Code…' },
                                { name: 'autore', type: 'VARCHAR(60)', placeholder: 'R. Martin…' },
                                { name: 'anno', type: 'INT', placeholder: '2008…' },
                            ],
                        },
                    },
                    {
                        badge: 'Step 2 · Compare la 5ª colonna',
                        caption: 'ADD COLUMN aggancia la colonna pagine a destra senza toccare le altre colonne.',
                        commandSql: 'ALTER TABLE libri ADD COLUMN pagine INT;',
                        scene: {
                            kind: 'schema-skeleton',
                            tableName: 'libri',
                            columns: [
                                { name: 'id', type: 'INT', isPk: true, placeholder: '1, 2' },
                                { name: 'titolo', type: 'VARCHAR(100)', placeholder: 'Clean Code…' },
                                { name: 'autore', type: 'VARCHAR(60)', placeholder: 'R. Martin…' },
                                { name: 'anno', type: 'INT', placeholder: '2008…' },
                                { name: 'pagine', type: 'INT', placeholder: 'NULL', status: 'added' },
                            ],
                        },
                    },
                    {
                        badge: 'Step 3 · Effetto sulle righe esistenti',
                        caption: 'Sulle righe già presenti in tabella, la nuova colonna parte con NULL (salvo specificare un DEFAULT).',
                        commandSql: 'SELECT * FROM libri;',
                        scene: {
                            kind: 'table-flow',
                            tableName: 'libri',
                            columns: [
                                { key: 'id', label: 'id' },
                                { key: 'titolo', label: 'titolo' },
                                { key: 'autore', label: 'autore' },
                                { key: 'anno', label: 'anno' },
                                { key: 'pagine', label: 'pagine', highlight: 'added' },
                            ],
                            rows: [
                                { id: '1', status: 'normal', cells: { id: '1', titolo: 'Clean Code', autore: 'R. Martin', anno: '2008', pagine: 'NULL' } },
                                { id: '2', status: 'normal', cells: { id: '2', titolo: 'DDIA', autore: 'M. Kleppmann', anno: '2017', pagine: 'NULL' } },
                            ],
                        },
                    },
                ],
            },
            {
                id: 'drop-col',
                label: 'DROP COLUMN',
                title: '4. ALTER TABLE DROP COLUMN — Rimuovere una colonna',
                explanation:
                    'Quando una colonna non serve più, DROP COLUMN la rimuove dallo schema insieme a tutti i valori contenuti in quella colonna.',
                anatomyTitle: 'Anatomia di DROP COLUMN',
                anatomyLines: [
                    {
                        tokens: [
                            { id: 'alt', code: 'ALTER TABLE libri', role: 'Tabella bersaglio', description: 'Modifica la struttura della tabella libri.', color: 'emerald' },
                            { id: 'drop', code: 'DROP COLUMN', role: 'Rimozione colonna', description: 'Elimina definitivamente la colonna e i suoi dati.', color: 'rose' },
                            { id: 'col', code: 'anno', role: 'Colonna da eliminare', description: 'L’unica colonna che verrà rimossa.', color: 'amber' },
                        ],
                        suffix: ';',
                    },
                ],
                frames: [
                    {
                        badge: 'Step 1 · Rimozione della colonna anno',
                        caption: 'PostgreSQL rimuove la colonna anno lasciando intatte tutte le altre colonne.',
                        commandSql: 'ALTER TABLE libri DROP COLUMN anno;',
                        scene: {
                            kind: 'schema-skeleton',
                            tableName: 'libri',
                            columns: [
                                { name: 'id', type: 'INT', isPk: true, placeholder: '1, 2' },
                                { name: 'titolo', type: 'VARCHAR(100)', placeholder: 'Clean Code…' },
                                { name: 'autore', type: 'VARCHAR(60)', placeholder: 'R. Martin…' },
                                { name: 'anno', type: 'INT', placeholder: '2008…', status: 'dropped' },
                                { name: 'pagine', type: 'INT', placeholder: 'NULL' },
                            ],
                        },
                    },
                    {
                        badge: 'Step 2 · Schema aggiornato',
                        caption: 'La tabella ora ha 4 colonne pulite (id, titolo, autore, pagine).',
                        scene: {
                            kind: 'schema-skeleton',
                            tableName: 'libri',
                            columns: [
                                { name: 'id', type: 'INT', isPk: true, placeholder: '1, 2' },
                                { name: 'titolo', type: 'VARCHAR(100)', placeholder: 'Clean Code…' },
                                { name: 'autore', type: 'VARCHAR(60)', placeholder: 'R. Martin…' },
                                { name: 'pagine', type: 'INT', placeholder: 'NULL' },
                            ],
                        },
                    },
                ],
            },
            {
                id: 'drop-table',
                label: 'DROP TABLE',
                title: '5. DROP TABLE — Eliminare l’intera tabella',
                explanation:
                    'A differenza di DELETE (che svuota solo le righe), DROP TABLE cancella sia tutti i dati sia la definizione stessa della tabella dal database.',
                anatomyTitle: 'Anatomia di DROP TABLE',
                anatomyLines: [
                    {
                        tokens: [
                            { id: 'drop', code: 'DROP TABLE', role: 'Eliminazione struttura', description: 'Cancella completamente la tabella dal catalogo del database.', color: 'rose' },
                            { id: 'if', code: 'IF EXISTS', role: 'Clausola sicura', description: 'Evita un errore se la tabella non esiste più.', color: 'amber' },
                            { id: 'tbl', code: 'libri', role: 'Tabella da eliminare', description: 'Nome della tabella che verrà smantellata.', color: 'purple' },
                        ],
                        suffix: ';',
                    },
                ],
                frames: [
                    {
                        badge: 'Step 1 · Smantellamento',
                        caption: 'DROP TABLE rimuove tutte le colonne e tutti i record associati a libri.',
                        commandSql: 'DROP TABLE IF EXISTS libri;',
                        scene: {
                            kind: 'schema-skeleton',
                            tableName: 'libri',
                            columns: [
                                { name: 'id', type: 'INT', isPk: true, status: 'dropped' },
                                { name: 'titolo', type: 'VARCHAR(100)', status: 'dropped' },
                                { name: 'autore', type: 'VARCHAR(60)', status: 'dropped' },
                                { name: 'pagine', type: 'INT', status: 'dropped' },
                            ],
                        },
                    },
                    {
                        badge: 'Step 2 · Schema di nuovo vuoto',
                        caption: 'La tabella libri non esiste più nel database. (Nel laboratorio puoi sempre usare Ripristina Dataset).',
                        scene: {
                            kind: 'empty-db',
                            schemaName: 'public',
                            droppedTableName: 'libri',
                            message: 'Tabella libri eliminata definitivamente dallo schema public.',
                        },
                    },
                ],
            },
        ],
        summaryItems: [
            { command: 'INT / NUMERIC / VARCHAR / TEXT / BOOLEAN / TIMESTAMPTZ', effect: 'Definiscono il tipo e la precisione dei valori ammessi in ogni colonna.' },
            { command: 'CREATE TABLE nome (...)', effect: 'Crea una nuova tabella vuota con colonne e tipi.' },
            { command: 'ALTER TABLE ... ADD COLUMN', effect: 'Aggiunge una nuova colonna senza perdere i dati esistenti.' },
            { command: 'ALTER TABLE ... DROP COLUMN', effect: 'Rimuove definitivamente una singola colonna.' },
            { command: 'DROP TABLE IF EXISTS nome', effect: 'Cancella l’intera tabella e tutte le sue righe.' },
        ],
        goldenRule:
            'Una volta creata la tabella, non rilanciare CREATE TABLE IF NOT EXISTS per aggiungere colonne (Postgres lo ignora): usa sempre ALTER TABLE.',
    },

    // =========================================================================
    // FASE 2.2 — VINCOLI DI INTEGRITÀ
    // =========================================================================
    'ddl-constraints': {
        conceptId: 'ddl-constraints',
        phaseLabel: 'Fase 2 · Struttura (DDL) & Dati (DML)',
        title: 'Vincoli di Integrità (NOT NULL, UNIQUE, CHECK)',
        subtitle: 'Trasforma PostgreSQL in un guardiano automatico che identifica ogni riga (PRIMARY KEY) e respinge dati incompleti, duplicati o fuori regola.',
        concepts: [
            {
                id: 'primary-key-identity',
                label: 'PK & IDENTITY',
                title: '1. PRIMARY KEY, SERIAL e IDENTITY — Identificare ogni riga',
                explanation:
                    'La PRIMARY KEY (Chiave Primaria) identifica in modo univoco ogni riga della tabella: equivale a UNIQUE + NOT NULL. Per generare ID automatici si usava SERIAL (scorciatoia storica di Postgres), mentre lo standard SQL moderno consigliato è GENERATED ALWAYS AS IDENTITY. Quando l’unicità dipende da due colonne insieme, si usa una PK composita.',
                anatomyTitle: 'Anatomia: PK con SERIAL, IDENTITY e PK Composita',
                anatomyLines: [
                    {
                        tokens: [
                            { id: 'pk-ser', code: 'id SERIAL', role: 'Auto-incremento storico', description: 'Scorciatoia classica di PostgreSQL basata su una sequenza. Permette ancora di inserire un id manuale per errore.', color: 'slate' },
                            { id: 'pk-1', code: 'PRIMARY KEY', role: 'Chiave Primaria', description: 'Vincolo che unisce UNIQUE + NOT NULL: vieta sia duplicati sia valori vuoti sull’identificativo della riga.', color: 'amber' },
                        ],
                        suffix: ' -- sintassi classica',
                    },
                    {
                        tokens: [
                            { id: 'pk-id-col', code: 'id INT', role: 'Tipo intero esplicito', description: 'Colonna numerica gestita dal motore.', color: 'slate' },
                            { id: 'pk-ident', code: 'GENERATED ALWAYS AS IDENTITY', role: 'Standard SQL moderno', description: 'Consigliato in PostgreSQL 10+: genera 1, 2, 3… e impedisce di sovrascrivere manualmente l’ID per errore (esiste anche GENERATED BY DEFAULT se vuoi consentire override).', color: 'sky' },
                            { id: 'pk-2', code: 'PRIMARY KEY', role: 'Chiave Primaria', description: 'Garantisce unicità e crea automaticamente un indice univoco.', color: 'amber' },
                        ],
                        suffix: ' -- consigliata',
                    },
                    {
                        tokens: [
                            { id: 'pk-comp', code: 'PRIMARY KEY (studente_id, corso_id)', role: 'PK Composita (2 colonne)', description: 'Rende unica la coppia di colonne: lo stesso studente può iscriversi a più corsi, ma mai due volte allo stesso corso.', color: 'purple' },
                        ],
                        suffix: ' -- chiave su più colonne',
                    },
                ],
                frames: [
                    {
                        badge: 'Step 1 · PK singola con IDENTITY (vs SERIAL)',
                        caption: 'PRIMARY KEY unisce UNIQUE + NOT NULL (icona chiave gialla). GENERATED ALWAYS AS IDENTITY è l’alternativa SQL moderna a SERIAL: gestisce da sola il contatore e impedisce inserimenti manuali accidentali sull’ID.',
                        commandSql: 'CREATE TABLE studenti (id INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, nome VARCHAR(60) NOT NULL);',
                        scene: {
                            kind: 'schema-skeleton',
                            tableName: 'studenti',
                            columns: [
                                { name: 'id', type: 'INT IDENTITY', isPk: true, placeholder: 'Auto 1, 2, 3…', status: 'added' },
                                { name: 'nome', type: 'VARCHAR(60)', placeholder: 'obbligatorio' },
                            ],
                        },
                    },
                    {
                        badge: 'Step 2 · La PK blocca duplicati e NULL (es. con SERIAL)',
                        caption: 'Con SERIAL (o GENERATED BY DEFAULT AS IDENTITY) Postgres accetta un id passato a mano, ma lo scudo PRIMARY KEY blocca subito id = 1 duplicato (e qualsiasi NULL). Con GENERATED ALWAYS AS IDENTITY l’id esplicito verrebbe bloccato ancora prima.',
                        commandSql: "INSERT INTO studenti (id, nome) VALUES (1, 'Marco'); -- su tabella con id SERIAL PRIMARY KEY",
                        scene: {
                            kind: 'constraint-gate',
                            tableName: 'studenti',
                            incomingValues: [
                                { col: 'id', val: '1', highlight: 'error' },
                                { col: 'nome', val: 'Marco' },
                            ],
                            ruleLabel: 'PRIMARY KEY (id)',
                            verdict: 'block',
                            sqlState: '23505',
                            reason: 'Chiave primaria duplicata: id = 1 appartiene già a Sara. Inoltre una PRIMARY KEY non accetta mai NULL.',
                            existingColumns: ['id', 'nome'],
                            existingRows: [
                                { cells: { id: '1', nome: 'Sara' }, highlight: 'conflict' },
                            ],
                        },
                    },
                    {
                        badge: 'Step 3 · Chiave Primaria Composita (2 colonne)',
                        caption: 'Nelle tabelle di associazione (es. studenti iscritti ai corsi) spesso non serve un id fittizio: la PK composita protegge la coppia (studente_id, corso_id), entrambe marcate con la chiave.',
                        commandSql: 'CREATE TABLE iscrizioni (studente_id INT, corso_id INT, data_iscrizione DATE, PRIMARY KEY (studente_id, corso_id));',
                        scene: {
                            kind: 'schema-skeleton',
                            tableName: 'iscrizioni',
                            columns: [
                                { name: 'studente_id', type: 'INT', isPk: true, placeholder: 'parte 1 PK', status: 'modified' },
                                { name: 'corso_id', type: 'INT', isPk: true, placeholder: 'parte 2 PK', status: 'modified' },
                                { name: 'data_iscrizione', type: 'DATE', placeholder: '2026-03-15' },
                            ],
                        },
                    },
                    {
                        badge: 'Step 4 · Come ragiona la PK composita',
                        caption: 'Con una PK composita i singoli valori possono ripetersi (studente_id = 1 appare su corsi diversi 101 e 102), ma la coppia (1, 101) non può mai essere inserita due volte.',
                        commandSql: "INSERT INTO iscrizioni (studente_id, corso_id, data_iscrizione) VALUES (1, 101, '2026-03-20');",
                        scene: {
                            kind: 'constraint-gate',
                            tableName: 'iscrizioni',
                            incomingValues: [
                                { col: 'studente_id', val: '1', highlight: 'error' },
                                { col: 'corso_id', val: '101', highlight: 'error' },
                                { col: 'data_iscrizione', val: '2026-03-20' },
                            ],
                            ruleLabel: 'PRIMARY KEY (studente_id, corso_id)',
                            verdict: 'block',
                            sqlState: '23505',
                            reason: 'La coppia (1, 101) esiste già! Lo studente 1 può iscriversi al corso 102, ma non due volte allo stesso corso 101.',
                            existingColumns: ['studente_id', 'corso_id', 'data_iscrizione'],
                            existingRows: [
                                { cells: { studente_id: '1', corso_id: '101', data_iscrizione: '2026-03-10' }, highlight: 'conflict' },
                                { cells: { studente_id: '1', corso_id: '102', data_iscrizione: '2026-03-12' }, highlight: 'normal' },
                            ],
                        },
                    },
                ],
            },
            {
                id: 'not-null-default',
                label: 'NOT NULL & DEFAULT',
                title: '2. NOT NULL e DEFAULT — Obbligatori e Valori Automatici',
                explanation:
                    'NOT NULL vieta di lasciare una colonna vuota; DEFAULT riempie automaticamente la colonna quando non passi un valore durante l’INSERT.',
                anatomyTitle: 'Anatomia di NOT NULL e DEFAULT',
                anatomyLines: [
                    {
                        tokens: [
                            { id: 'c1', code: 'nome VARCHAR(60)', role: 'Colonna nome', description: 'Testo fino a 60 caratteri.', color: 'sky' },
                            { id: 'nn', code: 'NOT NULL', role: 'Campo obbligatorio', description: 'Se provi a inserire NULL o ometti la colonna, PostgreSQL blocca la scrittura (SQLSTATE 23502).', color: 'rose' },
                        ],
                        suffix: ',',
                    },
                    {
                        tokens: [
                            { id: 'c2', code: 'attivo BOOLEAN', role: 'Colonna stato', description: 'Valore vero/falso.', color: 'sky' },
                            { id: 'def', code: 'DEFAULT true', role: 'Valore automatico', description: 'Se non specifichi attivo nell’INSERT, PostgreSQL inserisce automaticamente true.', color: 'emerald' },
                        ],
                    },
                ],
                frames: [
                    {
                        badge: 'Step 1 · Violazione NOT NULL',
                        caption: 'Proviamo a inserire uno studente senza il campo nome: lo scudo NOT NULL blocca tutto prima di sporcare la tabella.',
                        commandSql: "INSERT INTO studenti (email, eta) VALUES ('marco@mail.it', 21);",
                        scene: {
                            kind: 'constraint-gate',
                            tableName: 'studenti',
                            incomingValues: [
                                { col: 'email', val: 'marco@mail.it' },
                                { col: 'nome', val: 'NULL', highlight: 'error' },
                                { col: 'eta', val: '21' },
                            ],
                            ruleLabel: 'NOT NULL (nome)',
                            verdict: 'block',
                            sqlState: '23502',
                            reason: 'La colonna "nome" non accetta valori NULL: inserimento annullato.',
                            existingColumns: ['id', 'email', 'nome', 'eta', 'attivo'],
                            existingRows: [],
                        },
                    },
                    {
                        badge: 'Step 2 · Inserimento valido + DEFAULT',
                        caption: 'Passando nome, la riga supera il controllo e PostgreSQL compila in automatico attivo = true.',
                        commandSql: "INSERT INTO studenti (email, nome, eta) VALUES ('sara@mail.it', 'Sara', 22);",
                        scene: {
                            kind: 'constraint-gate',
                            tableName: 'studenti',
                            incomingValues: [
                                { col: 'email', val: 'sara@mail.it', highlight: 'ok' },
                                { col: 'nome', val: 'Sara', highlight: 'ok' },
                                { col: 'eta', val: '22', highlight: 'ok' },
                                { col: 'attivo', val: 'true (auto)', highlight: 'auto' },
                            ],
                            ruleLabel: 'NOT NULL + DEFAULT true',
                            verdict: 'pass',
                            reason: 'Tutti i campi obbligatori sono presenti e DEFAULT applica attivo = true.',
                            existingColumns: ['id', 'email', 'nome', 'eta', 'attivo'],
                            existingRows: [
                                {
                                    cells: { id: '1', email: 'sara@mail.it', nome: 'Sara', eta: '22', attivo: 'true' },
                                    highlight: 'inserted',
                                },
                            ],
                        },
                    },
                ],
            },
            {
                id: 'unique',
                label: 'UNIQUE',
                title: '3. UNIQUE — Vietare i Duplicati',
                explanation:
                    'UNIQUE impedisce che due righe abbiano lo stesso valore in una colonna (come email o codice fiscale), creando automaticamente un indice univoco.',
                anatomyTitle: 'Anatomia di UNIQUE',
                anatomyLines: [
                    {
                        tokens: [
                            { id: 'col', code: 'email VARCHAR(100)', role: 'Colonna email', description: 'Indirizzo email dello studente.', color: 'sky' },
                            { id: 'uq', code: 'UNIQUE', role: 'Vincolo di unicità', description: 'Respinge qualsiasi INSERT o UPDATE con una email già presente (SQLSTATE 23505).', color: 'purple' },
                            { id: 'nn', code: 'NOT NULL', role: 'Obbligatorio', description: 'Spesso combinato con UNIQUE per evitare email mancanti.', color: 'amber' },
                        ],
                    },
                ],
                frames: [
                    {
                        badge: 'Step 1 · Primo inserimento ok',
                        caption: 'sara@mail.it non esiste ancora in tabella: la riga entra senza problemi.',
                        commandSql: "INSERT INTO studenti (email, nome, eta) VALUES ('sara@mail.it', 'Sara', 22);",
                        scene: {
                            kind: 'constraint-gate',
                            tableName: 'studenti',
                            incomingValues: [
                                { col: 'email', val: 'sara@mail.it', highlight: 'ok' },
                                { col: 'nome', val: 'Sara' },
                                { col: 'eta', val: '22' },
                            ],
                            ruleLabel: 'UNIQUE (email)',
                            verdict: 'pass',
                            reason: 'Nessun duplicato trovato per "sara@mail.it".',
                            existingColumns: ['id', 'email', 'nome', 'eta'],
                            existingRows: [
                                { cells: { id: '1', email: 'sara@mail.it', nome: 'Sara', eta: '22' }, highlight: 'inserted' },
                            ],
                        },
                    },
                    {
                        badge: 'Step 2 · Email duplicata respinta',
                        caption: 'Se Marco prova a registrarsi con sara@mail.it, lo scudo UNIQUE blocca la scrittura.',
                        commandSql: "INSERT INTO studenti (email, nome, eta) VALUES ('sara@mail.it', 'Marco', 25);",
                        scene: {
                            kind: 'constraint-gate',
                            tableName: 'studenti',
                            incomingValues: [
                                { col: 'email', val: 'sara@mail.it', highlight: 'error' },
                                { col: 'nome', val: 'Marco' },
                                { col: 'eta', val: '25' },
                            ],
                            ruleLabel: 'UNIQUE (email)',
                            verdict: 'block',
                            sqlState: '23505',
                            reason: 'Chiave duplicata: "sara@mail.it" è già usata dalla riga id = 1.',
                            existingColumns: ['id', 'email', 'nome', 'eta'],
                            existingRows: [
                                { cells: { id: '1', email: 'sara@mail.it', nome: 'Sara', eta: '22' }, highlight: 'conflict' },
                            ],
                        },
                    },
                ],
            },
            {
                id: 'check',
                label: 'CHECK',
                title: '4. CHECK — Regole Personalizzate sui Valori',
                explanation:
                    'CHECK permette di scrivere una condizione logica direttamente nello schema (es. eta >= 14 o prezzo > 0): ogni scrittura che la viola viene respinta.',
                anatomyTitle: 'Anatomia di CHECK',
                anatomyLines: [
                    {
                        tokens: [
                            { id: 'col', code: 'eta INT', role: 'Colonna numerica', description: 'Memorizza l’età dello studente.', color: 'sky' },
                            { id: 'chk', code: 'CHECK', role: 'Vincolo di regola', description: 'Impone un predicato che deve risultare VERO ad ogni INSERT o UPDATE.', color: 'emerald' },
                            { id: 'expr', code: '(eta >= 14)', role: 'Condizione logica', description: 'Qualsiasi valore inferiore a 14 fa scattare SQLSTATE 23514.', color: 'amber' },
                        ],
                    },
                ],
                frames: [
                    {
                        badge: 'Step 1 · Test che viola CHECK (eta = 10)',
                        caption: 'Proviamo a inserire Luca con eta = 10: la regola (10 >= 14) è FALSA e PostgreSQL rifiuta la riga.',
                        commandSql: "INSERT INTO studenti (email, nome, eta) VALUES ('luca@mail.it', 'Luca', 10);",
                        scene: {
                            kind: 'constraint-gate',
                            tableName: 'studenti',
                            incomingValues: [
                                { col: 'email', val: 'luca@mail.it' },
                                { col: 'nome', val: 'Luca' },
                                { col: 'eta', val: '10', highlight: 'error' },
                            ],
                            ruleLabel: 'CHECK (eta >= 14)',
                            verdict: 'block',
                            sqlState: '23514',
                            reason: 'Condizione violata: 10 non è >= 14. Nessuna riga è stata inserita.',
                            existingColumns: ['id', 'email', 'nome', 'eta'],
                            existingRows: [
                                { cells: { id: '1', email: 'sara@mail.it', nome: 'Sara', eta: '22' }, highlight: 'normal' },
                            ],
                        },
                    },
                    {
                        badge: 'Step 2 · Test valido (eta = 18)',
                        caption: 'Correggendo eta = 18, la condizione (18 >= 14) è VERA e Luca viene salvato regolarmente.',
                        commandSql: "INSERT INTO studenti (email, nome, eta) VALUES ('luca@mail.it', 'Luca', 18);",
                        scene: {
                            kind: 'constraint-gate',
                            tableName: 'studenti',
                            incomingValues: [
                                { col: 'email', val: 'luca@mail.it', highlight: 'ok' },
                                { col: 'nome', val: 'Luca', highlight: 'ok' },
                                { col: 'eta', val: '18', highlight: 'ok' },
                            ],
                            ruleLabel: 'CHECK (eta >= 14)',
                            verdict: 'pass',
                            reason: '18 >= 14 è VERO: lo scudo approva il salvataggio.',
                            existingColumns: ['id', 'email', 'nome', 'eta'],
                            existingRows: [
                                { cells: { id: '1', email: 'sara@mail.it', nome: 'Sara', eta: '22' }, highlight: 'normal' },
                                { cells: { id: '2', email: 'luca@mail.it', nome: 'Luca', eta: '18' }, highlight: 'inserted' },
                            ],
                        },
                    },
                ],
            },
        ],
        summaryItems: [
            { command: 'GENERATED ALWAYS AS IDENTITY PRIMARY KEY', effect: 'Chiave primaria auto-incrementale moderna (alternativa SQL a SERIAL): garantisce UNIQUE + NOT NULL.' },
            { command: 'PRIMARY KEY (col1, col2)', effect: 'Chiave primaria composita: vieta duplicati sulla combinazione di più colonne.' },
            { command: 'NOT NULL', effect: 'Impedisce valori mancanti (errore 23502).' },
            { command: 'DEFAULT valore', effect: 'Compila la colonna in automatico se omessa.' },
            { command: 'UNIQUE', effect: 'Vieta duplicati nella colonna (errore 23505).' },
            { command: 'CHECK (condizione)', effect: 'Impone una regola logica personalizzata (errore 23514).' },
        ],
        goldenRule:
            'Metti le regole di integrità direttamente nel database: anche se un bug arriva dal frontend o da uno script, PostgreSQL proteggerà sempre i dati.',
    },

    // =========================================================================
    // FASE 2.3 — DATI (DML): INSERT, UPDATE, DELETE, RETURNING & ON CONFLICT
    // =========================================================================
    'dml-mutations-returning': {
        conceptId: 'dml-mutations-returning',
        phaseLabel: 'Fase 2 · Struttura (DDL) & Dati (DML)',
        title: 'Dati (DML): INSERT, UPDATE, DELETE e RETURNING',
        subtitle: 'Scopri i comandi sui Dati (DML — Data Manipulation Language): come cambiano le righe in PostgreSQL, perché un UPDATE sposta il ctid (MVCC) e come fare Upsert atomici.',
        concepts: [
            {
                id: 'insert-returning',
                label: 'INSERT + RETURNING',
                title: '1. INSERT e RETURNING — Inserire e ottenere subito i dati',
                explanation:
                    'INSERT aggiunge nuove tuple alla tabella. Aggiungendo RETURNING alla fine, PostgreSQL ti restituisce subito la riga appena creata (incluso l’id auto-generato) senza una seconda SELECT.',
                anatomyTitle: 'Anatomia di INSERT ... RETURNING',
                anatomyLines: [
                    {
                        tokens: [
                            { id: 'ins', code: 'INSERT INTO', role: 'Inserimento Dati (DML)', description: 'Comando DML (Data Manipulation Language): aggiunge una o più nuove righe.', color: 'emerald' },
                            { id: 'tbl', code: 'magazzino (sku, prodotto, quantita, prezzo)', role: 'Tabella e colonne', description: 'Elenca le colonne che stai compilando (id viene generato da SERIAL).', color: 'sky' },
                        ],
                    },
                    {
                        tokens: [
                            { id: 'val', code: "VALUES ('CAM-04', 'Webcam 4K', 8, 99.00)", role: 'Valori', description: 'I dati della nuova riga nello stesso ordine delle colonne.', color: 'amber' },
                        ],
                    },
                    {
                        tokens: [
                            { id: 'ret', code: 'RETURNING id, sku', role: 'Output atomico', description: 'Restituisce immediatamente i campi scelti della riga appena inserita.', color: 'purple' },
                        ],
                        suffix: ';',
                    },
                ],
                frames: [
                    {
                        badge: 'Step 1 · Tabella magazzino iniziale',
                        caption: 'La tabella contiene 3 prodotti con i rispettivi indirizzi fisici ctid.',
                        scene: {
                            kind: 'table-flow',
                            tableName: 'magazzino',
                            columns: [
                                { key: 'id', label: 'id' },
                                { key: 'sku', label: 'sku' },
                                { key: 'prodotto', label: 'prodotto' },
                                { key: 'quantita', label: 'quantita' },
                                { key: 'prezzo', label: 'prezzo' },
                            ],
                            rows: [
                                { id: '1', ctid: '(0,1)', status: 'normal', cells: { id: '1', sku: 'KEY-01', prodotto: 'Tastiera', quantita: '12', prezzo: '129.00' } },
                                { id: '2', ctid: '(0,2)', status: 'normal', cells: { id: '2', sku: 'MON-27', prodotto: 'Monitor 4K', quantita: '5', prezzo: '349.00' } },
                                { id: '3', ctid: '(0,3)', status: 'normal', cells: { id: '3', sku: 'USB-C9', prodotto: 'Hub USB-C', quantita: '0', prezzo: '39.90' } },
                            ],
                        },
                    },
                    {
                        badge: 'Step 2 · Riga inserita + RETURNING',
                        caption: 'La riga entra in verde con id = 4 e ctid (0,4). Sotto compare subito il risultato di RETURNING.',
                        commandSql: "INSERT INTO magazzino (sku, prodotto, quantita, prezzo) VALUES ('CAM-04', 'Webcam 4K', 8, 99.00) RETURNING id, sku;",
                        scene: {
                            kind: 'table-flow',
                            tableName: 'magazzino',
                            columns: [
                                { key: 'id', label: 'id' },
                                { key: 'sku', label: 'sku' },
                                { key: 'prodotto', label: 'prodotto' },
                                { key: 'quantita', label: 'quantita' },
                                { key: 'prezzo', label: 'prezzo' },
                            ],
                            rows: [
                                { id: '1', ctid: '(0,1)', status: 'normal', cells: { id: '1', sku: 'KEY-01', prodotto: 'Tastiera', quantita: '12', prezzo: '129.00' } },
                                { id: '2', ctid: '(0,2)', status: 'normal', cells: { id: '2', sku: 'MON-27', prodotto: 'Monitor 4K', quantita: '5', prezzo: '349.00' } },
                                { id: '3', ctid: '(0,3)', status: 'normal', cells: { id: '3', sku: 'USB-C9', prodotto: 'Hub USB-C', quantita: '0', prezzo: '39.90' } },
                                { id: '4', ctid: '(0,4)', status: 'inserted', cells: { id: '4', sku: 'CAM-04', prodotto: 'Webcam 4K', quantita: '8', prezzo: '99.00' } },
                            ],
                            outputTitle: 'Output RETURNING (1 riga)',
                            outputColumns: ['id', 'sku'],
                            outputRows: [{ id: '4', sku: 'CAM-04' }],
                        },
                    },
                ],
            },
            {
                id: 'update-mvcc',
                label: 'UPDATE & MVCC',
                title: '2. UPDATE e MVCC — Modificare le righe',
                explanation:
                    'UPDATE modifica solo le righe filtrate dal WHERE. Curiosità da Senior: in PostgreSQL (MVCC) un UPDATE non sovrascrive fisicamente la vecchia riga, ma ne crea una nuova versione spostando il ctid!',
                anatomyTitle: 'Anatomia di UPDATE',
                anatomyLines: [
                    {
                        tokens: [
                            { id: 'upd', code: 'UPDATE magazzino', role: 'Tabella da modificare', description: 'Seleziona la tabella su cui intervenire.', color: 'emerald' },
                        ],
                    },
                    {
                        tokens: [
                            { id: 'set', code: 'SET quantita = quantita + 10, prezzo = 119.00', role: 'Nuovi valori', description: 'Puoi anche calcolare il nuovo valore partendo dal valore attuale.', color: 'amber' },
                        ],
                    },
                    {
                        tokens: [
                            { id: 'wh', code: "WHERE sku = 'KEY-01'", role: 'Filtro vitale', description: 'Senza WHERE verrebbero aggiornate TUTTE le righe della tabella!', color: 'rose' },
                            { id: 'ret', code: 'RETURNING sku, quantita, prezzo', role: 'Verifica immediata', description: 'Mostra subito i nuovi valori salvati.', color: 'purple' },
                        ],
                        suffix: ';',
                    },
                ],
                frames: [
                    {
                        badge: 'Step 1 · Individuazione riga',
                        caption: "Il WHERE aggancia solo la tastiera KEY-01 (quantita = 12, prezzo = 129.00, ctid = (0,1)).",
                        commandSql: "UPDATE magazzino SET quantita = quantita + 10, prezzo = 119.00 WHERE sku = 'KEY-01' RETURNING sku, quantita, prezzo;",
                        scene: {
                            kind: 'table-flow',
                            tableName: 'magazzino',
                            columns: [
                                { key: 'sku', label: 'sku' },
                                { key: 'prodotto', label: 'prodotto' },
                                { key: 'quantita', label: 'quantita' },
                                { key: 'prezzo', label: 'prezzo' },
                            ],
                            rows: [
                                { id: '1', ctid: '(0,1)', status: 'matched', cells: { sku: 'KEY-01', prodotto: 'Tastiera', quantita: '12', prezzo: '129.00' } },
                                { id: '2', ctid: '(0,2)', status: 'dimmed', cells: { sku: 'MON-27', prodotto: 'Monitor 4K', quantita: '5', prezzo: '349.00' } },
                                { id: '3', ctid: '(0,3)', status: 'dimmed', cells: { sku: 'USB-C9', prodotto: 'Hub USB-C', quantita: '0', prezzo: '39.90' } },
                            ],
                        },
                    },
                    {
                        badge: 'Step 2 · Diff celle + nuovo ctid (MVCC)',
                        caption: 'Le celle passano da 12→22 e 129→119; il ctid si sposta da (0,1) a (0,5) perché Postgres crea una nuova versione fisica.',
                        commandSql: "UPDATE magazzino SET quantita = quantita + 10, prezzo = 119.00 WHERE sku = 'KEY-01' RETURNING sku, quantita, prezzo;",
                        scene: {
                            kind: 'table-flow',
                            tableName: 'magazzino',
                            columns: [
                                { key: 'sku', label: 'sku' },
                                { key: 'prodotto', label: 'prodotto' },
                                { key: 'quantita', label: 'quantita' },
                                { key: 'prezzo', label: 'prezzo' },
                            ],
                            rows: [
                                {
                                    id: '1',
                                    ctid: '(0,5)',
                                    prevCtid: '(0,1)',
                                    status: 'updated',
                                    cells: { sku: 'KEY-01', prodotto: 'Tastiera', quantita: '22', prezzo: '119.00' },
                                    changedCells: {
                                        quantita: { before: '12', after: '22' },
                                        prezzo: { before: '129.00', after: '119.00' },
                                    },
                                },
                                { id: '2', ctid: '(0,2)', status: 'dimmed', cells: { sku: 'MON-27', prodotto: 'Monitor 4K', quantita: '5', prezzo: '349.00' } },
                                { id: '3', ctid: '(0,3)', status: 'dimmed', cells: { sku: 'USB-C9', prodotto: 'Hub USB-C', quantita: '0', prezzo: '39.90' } },
                            ],
                            outputTitle: 'Output RETURNING (1 riga)',
                            outputColumns: ['sku', 'quantita', 'prezzo'],
                            outputRows: [{ sku: 'KEY-01', quantita: '22', prezzo: '119.00' }],
                        },
                    },
                ],
            },
            {
                id: 'delete',
                label: 'DELETE',
                title: '3. DELETE — Eliminare righe specifiche',
                explanation:
                    'DELETE rimuove solo le righe che soddisfano il WHERE, mantenendo intatta la struttura della tabella. Con RETURNING vedi esattamente cosa è stato cancellato.',
                anatomyTitle: 'Anatomia di DELETE',
                anatomyLines: [
                    {
                        tokens: [
                            { id: 'del', code: 'DELETE FROM magazzino', role: 'Comando cancellazione', description: 'Rimuove righe dalla tabella magazzino.', color: 'rose' },
                            { id: 'wh', code: 'WHERE quantita = 0', role: 'Filtro sicurezza', description: 'Cancella solo i prodotti esauriti (senza WHERE svuota tutto!).', color: 'amber' },
                            { id: 'ret', code: 'RETURNING sku, prodotto', role: 'Conferma', description: 'Elenca le righe appena eliminate.', color: 'purple' },
                        ],
                        suffix: ';',
                    },
                ],
                frames: [
                    {
                        badge: 'Step 1 · Rimozione prodotto esaurito',
                        caption: 'Solo USB-C9 (quantita = 0) viene eliminato e restituito da RETURNING. Gli altri prodotti restano intatti.',
                        commandSql: 'DELETE FROM magazzino WHERE quantita = 0 RETURNING sku, prodotto;',
                        scene: {
                            kind: 'table-flow',
                            tableName: 'magazzino',
                            columns: [
                                { key: 'sku', label: 'sku' },
                                { key: 'prodotto', label: 'prodotto' },
                                { key: 'quantita', label: 'quantita' },
                            ],
                            rows: [
                                { id: '1', ctid: '(0,5)', status: 'normal', cells: { sku: 'KEY-01', prodotto: 'Tastiera', quantita: '22' } },
                                { id: '2', ctid: '(0,2)', status: 'normal', cells: { sku: 'MON-27', prodotto: 'Monitor 4K', quantita: '5' } },
                                { id: '3', ctid: '(0,3)', status: 'deleted', cells: { sku: 'USB-C9', prodotto: 'Hub USB-C', quantita: '0' } },
                            ],
                            outputTitle: 'Output RETURNING (1 riga eliminata)',
                            outputColumns: ['sku', 'prodotto'],
                            outputRows: [{ sku: 'USB-C9', prodotto: 'Hub USB-C' }],
                        },
                    },
                ],
            },
            {
                id: 'upsert',
                label: 'ON CONFLICT',
                title: '4. ON CONFLICT (Upsert) — Inserisci o Aggiorna',
                explanation:
                    'Quando importi dati che potrebbero già esistere (es. stesso sku), ON CONFLICT intercetta il duplicato e trasforma l’INSERT in un UPDATE atomico senza generare errori.',
                anatomyTitle: 'Anatomia di un Upsert PostgreSQL',
                anatomyLines: [
                    {
                        tokens: [
                            { id: 'ins', code: "INSERT INTO magazzino (sku, prodotto, quantita, prezzo) VALUES ('MON-27', 'Monitor 4K', 3, 329.00)", role: 'Tentativo INSERT', description: 'Prova a inserire il monitor con quantità 3.', color: 'sky' },
                        ],
                    },
                    {
                        tokens: [
                            { id: 'conf', code: 'ON CONFLICT (sku)', role: 'Intercetta duplicato', description: 'Se lo sku esiste già invece di dare errore 23505 attiva la regola qui sotto.', color: 'amber' },
                            { id: 'upd', code: 'DO UPDATE SET quantita = magazzino.quantita + EXCLUDED.quantita', role: 'Aggiornamento atomico', description: 'EXCLUDED rappresenta i nuovi valori che stavi tentando di inserire (3).', color: 'emerald' },
                        ],
                        suffix: ';',
                    },
                ],
                frames: [
                    {
                        badge: 'Step 1 · Senza ON CONFLICT',
                        caption: "Inserire di nuovo 'MON-27' con un INSERT normale fallisce subito per violazione del vincolo UNIQUE.",
                        commandSql: "INSERT INTO magazzino (sku, prodotto, quantita, prezzo) VALUES ('MON-27', 'Monitor 4K', 3, 329.00);",
                        scene: {
                            kind: 'constraint-gate',
                            tableName: 'magazzino',
                            incomingValues: [
                                { col: 'sku', val: 'MON-27', highlight: 'error' },
                                { col: 'quantita', val: '3' },
                                { col: 'prezzo', val: '329.00' },
                            ],
                            ruleLabel: 'UNIQUE (sku)',
                            verdict: 'block',
                            sqlState: '23505',
                            reason: 'Lo SKU "MON-27" esiste già: un INSERT semplice si blocca.',
                            existingColumns: ['sku', 'prodotto', 'quantita', 'prezzo'],
                            existingRows: [
                                { cells: { sku: 'MON-27', prodotto: 'Monitor 4K', quantita: '5', prezzo: '349.00' }, highlight: 'conflict' },
                            ],
                        },
                    },
                    {
                        badge: 'Step 2 · Con ON CONFLICT DO UPDATE',
                        caption: 'PostgreSQL trasforma il conflitto in un UPDATE: somma 3 unità (5→8) e aggiorna il prezzo (349→329).',
                        commandSql: "INSERT INTO magazzino (sku, prodotto, quantita, prezzo) VALUES ('MON-27', 'Monitor 4K', 3, 329.00) ON CONFLICT (sku) DO UPDATE SET quantita = magazzino.quantita + EXCLUDED.quantita, prezzo = EXCLUDED.prezzo;",
                        scene: {
                            kind: 'table-flow',
                            tableName: 'magazzino',
                            columns: [
                                { key: 'sku', label: 'sku' },
                                { key: 'prodotto', label: 'prodotto' },
                                { key: 'quantita', label: 'quantita' },
                                { key: 'prezzo', label: 'prezzo' },
                            ],
                            rows: [
                                { id: '1', ctid: '(0,5)', status: 'dimmed', cells: { sku: 'KEY-01', prodotto: 'Tastiera', quantita: '22', prezzo: '119.00' } },
                                {
                                    id: '2',
                                    ctid: '(0,6)',
                                    prevCtid: '(0,2)',
                                    status: 'updated',
                                    cells: { sku: 'MON-27', prodotto: 'Monitor 4K', quantita: '8', prezzo: '329.00' },
                                    changedCells: {
                                        quantita: { before: '5', after: '8' },
                                        prezzo: { before: '349.00', after: '329.00' },
                                    },
                                },
                            ],
                        },
                    },
                ],
            },
        ],
        summaryItems: [
            { command: 'INSERT INTO ... RETURNING *', effect: 'Aggiunge nuove righe e le restituisce subito.' },
            { command: 'UPDATE ... SET ... WHERE', effect: 'Modifica le righe filtrate creando una nuova versione MVCC (ctid).' },
            { command: 'DELETE FROM ... WHERE', effect: 'Elimina solo le righe filtrate mantenendo lo schema.' },
            { command: 'ON CONFLICT (col) DO UPDATE', effect: 'Inserisce se nuovo, aggiorna se già esistente (Upsert).' },
        ],
        goldenRule:
            'Scrivi sempre la clausola WHERE prima di lanciare UPDATE o DELETE, e usa RETURNING * per vedere subito l’effetto reale della mutazione.',
    },
}