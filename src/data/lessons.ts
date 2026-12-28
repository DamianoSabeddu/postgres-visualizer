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
    highlight?: 'normal' | 'selected' | 'filtered' | 'dimmed' | 'added'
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

export interface RelationGraphColumn {
    key: string
    label: string
    badge?: 'PK' | 'FK' | 'PK+FK'
}

export interface RelationGraphRow {
    id: string
    status?: 'normal' | 'highlight' | 'deleted' | 'updated' | 'blocked'
    cells: Record<string, string>
    changedCells?: Record<string, { before: string; after: string }>
}

export interface RelationGraphTable {
    id: string
    tableName: string
    role?: string
    position: 'left' | 'center' | 'right'
    columns: RelationGraphColumn[]
    rows: RelationGraphRow[]
}

export type RelationGraphEdgeState =
    | 'normal'
    | 'active'
    | 'blocked'
    | 'cascade'
    | 'set-null'
    | 'set-default'

export interface RelationGraphEdge {
    id: string
    fromTableId: string
    fromColKey: string
    toTableId: string
    toColKey: string
    cardinality?: string
    actionLabel?: string
    state?: RelationGraphEdgeState
    dashed?: boolean
}

export interface JoinMatchColumn {
    key: string
    label: string
    badge?: 'PK' | 'FK'
    highlight?: boolean
}

export interface JoinMatchRow {
    id: string
    status?: 'normal' | 'matched' | 'preserved-null' | 'excluded' | 'cross'
    cells: Record<string, string>
}

export interface JoinMatchTable {
    tableName: string
    alias?: string
    role?: string
    columns: JoinMatchColumn[]
    rows: JoinMatchRow[]
}

export interface JoinMatchEdge {
    id: string
    leftRowId: string
    rightRowId: string
    state?: 'matched' | 'cross' | 'dimmed'
}

export interface JoinMatchNullIndicator {
    side: 'left' | 'right'
    rowId: string
    label: string
}

export interface PipelineStagePill {
    step: number
    clause: string
    badge?: string
    status: 'active' | 'highlight' | 'blocked' | 'inactive'
}

export interface ExecutionOrderRow {
    writtenOrder: number
    clause: string
    snippet: string
    execStep: number
    role: string
    highlight?: boolean
}

export interface PipelineInputRow {
    id: string
    cells: Record<string, string>
    status: 'normal' | 'kept' | 'excluded'
    badge?: string
}

export interface PipelineBucketCard {
    id: string
    keyLabel: string
    rows: { id: string; text: string; highlightNull?: boolean }[]
    aggregates: { label: string; value: string; accent?: 'emerald' | 'sky' | 'amber' | 'purple' }[]
    status: 'normal' | 'accepted' | 'rejected'
    statusBadge?: string
}

export interface PipelineErrorBlock {
    sqlState: string
    stageLabel: string
    title: string
    detail: string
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
    | {
        kind: 'relation-graph'
        layout: 'parent-children' | 'junction'
        tables: RelationGraphTable[]
        edges: RelationGraphEdge[]
        note?: string
    }
    | {
        kind: 'join-match'
        joinLabel: string
        onLabel?: string
        leftTable: JoinMatchTable
        rightTable: JoinMatchTable
        edges: JoinMatchEdge[]
        nullIndicators?: JoinMatchNullIndicator[]
        outputTitle?: string
        outputColumns?: string[]
        outputRows?: Record<string, string>[]
        note?: string
    }
    | {
        kind: 'execution-pipeline'
        pipelineSteps?: PipelineStagePill[]
        orderComparison?: ExecutionOrderRow[]
        inputStage?: {
            title: string
            filterBadge?: string
            columns: string[]
            rows: PipelineInputRow[]
        }
        bucketsStage?: {
            title: string
            havingBadge?: string
            buckets: PipelineBucketCard[]
        }
        errorBlock?: PipelineErrorBlock
        outputTitle?: string
        outputBadges?: string[]
        outputColumns?: string[]
        outputRows?: Record<string, string>[]
        note?: string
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
        title: 'Leggere e Filtrare i Dati (SELECT e WHERE)',
        subtitle: 'Capire com’è strutturata una tabella e in quale ordine PostgreSQL legge i dati, scarta le righe e ritaglia le colonne.',
        concepts: [
            {
                id: 'table-anatomy',
                label: 'La Tabella',
                title: '1. Cos’è una Tabella — Colonne e Righe',
                explanation:
                    'Una tabella in PostgreSQL è una griglia ordinata che conserva dati dello stesso tipo: le colonne (attributi) definiscono le proprietà di ogni elemento, mentre le righe (record o tuple) rappresentano i singoli elementi completi.',
                anatomyTitle: 'Struttura concettuale della tabella utenti',
                anatomyLines: [
                    {
                        tokens: [
                            {
                                id: 'tab-entity',
                                code: 'Tabella: utenti',
                                role: 'Contenitore dei dati',
                                description: 'Raccoglie in un unico posto tutti gli account registrati nel database.',
                                color: 'emerald',
                            },
                        ],
                    },
                    {
                        tokens: [
                            {
                                id: 'tab-cols',
                                code: 'Colonne (attributi): id | nome | ruolo | attivo',
                                role: 'Proprietà in verticale',
                                description: 'Ogni colonna rappresenta una caratteristica precisa (es. il nome o il ruolo) e contiene sempre valori dello stesso tipo.',
                                color: 'sky',
                            },
                        ],
                    },
                    {
                        tokens: [
                            {
                                id: 'tab-row',
                                code: "Riga (record/tupla): (1, 'Damiano', 'Admin', true)",
                                role: 'Singolo elemento in orizzontale',
                                description: 'Una riga combina un valore per ciascuna colonna e descrive interamente un singolo utente.',
                                color: 'amber',
                            },
                        ],
                    },
                ],
                frames: [
                    {
                        badge: 'Step 1 · Colonne e Righe in utenti',
                        caption:
                            'La tabella utenti ha 4 colonne (attributi: id, nome, ruolo, attivo) e 4 righe (record/tuple), una per ogni persona registrata.',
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
                                { id: '1', status: 'normal', cells: { id: '1', nome: 'Damiano', ruolo: 'Admin', attivo: 'true' } },
                                { id: '2', status: 'normal', cells: { id: '2', nome: 'Mario', ruolo: 'User', attivo: 'true' } },
                                { id: '3', status: 'normal', cells: { id: '3', nome: 'Luigi', ruolo: 'User', attivo: 'false' } },
                                { id: '4', status: 'normal', cells: { id: '4', nome: 'Claudia', ruolo: 'Editor', attivo: 'true' } },
                            ],
                            note: 'In verticale leggi le colonne (attributi); in orizzontale ogni riga (record/tupla) descrive un singolo utente.',
                        },
                    },
                ],
            },
            {
                id: 'from',
                label: 'FROM',
                title: '2. FROM — Scegliere la tabella sorgente',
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
                                { id: '4', ctid: '(0,4)', status: 'normal', cells: { id: '4', nome: 'Claudia', ruolo: 'Editor', attivo: 'true' } },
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
                                { id: '4', ctid: '(0,4)', status: 'matched', cells: { id: '4', nome: 'Claudia', ruolo: 'Editor', attivo: 'true' } },
                            ],
                        },
                    },
                ],
            },
            {
                id: 'where',
                label: 'WHERE',
                title: '3. WHERE — Filtrare le righe (Restrizione)',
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
                        caption: "Con ruolo = 'User' vengono scartati Damiano (Admin) e Claudia (Editor). Restano 2 righe.",
                        commandSql: "SELECT * FROM utenti WHERE ruolo = 'User';",
                        scene: {
                            kind: 'table-flow',
                            tableName: 'utenti',
                            columns: [
                                { key: 'id', label: 'id' },
                                { key: 'nome', label: 'nome' },
                                { key: 'ruolo', label: 'ruolo', highlight: 'filtered' },
                                { key: 'attivo', label: 'attivo' },
                            ],
                            rows: [
                                { id: '1', ctid: '(0,1)', status: 'dimmed', cells: { id: '1', nome: 'Damiano', ruolo: 'Admin', attivo: 'true' } },
                                { id: '2', ctid: '(0,2)', status: 'matched', cells: { id: '2', nome: 'Mario', ruolo: 'User', attivo: 'true' } },
                                { id: '3', ctid: '(0,3)', status: 'matched', cells: { id: '3', nome: 'Luigi', ruolo: 'User', attivo: 'false' } },
                                { id: '4', ctid: '(0,4)', status: 'dimmed', cells: { id: '4', nome: 'Claudia', ruolo: 'Editor', attivo: 'true' } },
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
                                { key: 'ruolo', label: 'ruolo', highlight: 'filtered' },
                                { key: 'attivo', label: 'attivo', highlight: 'filtered' },
                            ],
                            rows: [
                                { id: '1', ctid: '(0,1)', status: 'dimmed', cells: { id: '1', nome: 'Damiano', ruolo: 'Admin', attivo: 'true' } },
                                { id: '2', ctid: '(0,2)', status: 'matched', cells: { id: '2', nome: 'Mario', ruolo: 'User', attivo: 'true' } },
                                { id: '3', ctid: '(0,3)', status: 'dimmed', cells: { id: '3', nome: 'Luigi', ruolo: 'User', attivo: 'false' } },
                                { id: '4', ctid: '(0,4)', status: 'dimmed', cells: { id: '4', nome: 'Claudia', ruolo: 'Editor', attivo: 'true' } },
                            ],
                        },
                    },
                ],
            },
            {
                id: 'select',
                label: 'SELECT',
                title: '4. SELECT — Ritagliare le colonne (Proiezione)',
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
                                { id: '4', ctid: '(0,4)', status: 'matched', cells: { id: '4', nome: 'Claudia', ruolo: 'Editor', attivo: 'true' } },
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
                                { id: '4', ctid: '(0,4)', status: 'matched', cells: { id: '4', nome: 'Claudia', ruolo: 'Editor', attivo: 'true' } },
                            ],
                            outputTitle: 'Risultato Proiezione (3 righe)',
                            outputColumns: ['nome', 'ruolo'],
                            outputRows: [
                                { nome: 'Damiano', ruolo: 'Admin' },
                                { nome: 'Mario', ruolo: 'User' },
                                { nome: 'Claudia', ruolo: 'Editor' },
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
                                { key: 'sconto', label: 'sconto', highlight: 'filtered' },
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
    // FASE 1.3 — ORDINAMENTO (ORDER BY), PAGINAZIONE (LIMIT/OFFSET) E DISTINCT
    // =========================================================================
    'sorting-pagination-distinct': {
        conceptId: 'sorting-pagination-distinct',
        phaseLabel: 'Fase 1 · Fondamenti',
        title: 'Ordinamento (ORDER BY), Paginazione (LIMIT/OFFSET) e DISTINCT',
        subtitle:
            'Controllare l’ordine finale delle righe, estrarre una pagina alla volta e rimuovere i valori duplicati dal risultato.',
        concepts: [
            {
                id: 'order-by',
                label: 'ORDER BY',
                title: '1. ORDER BY — Ordinare su una o più colonne e gestire i NULL',
                explanation:
                    'Senza ORDER BY PostgreSQL non garantisce alcun ordine stabile delle righe. Con ORDER BY puoi ordinare in modo crescente (ASC, predefinito) o decrescente (DESC), combinare più colonne in cascata e decidere esplicitamente dove posizionare i valori NULL con NULLS FIRST o NULLS LAST.',
                anatomyTitle: 'Anatomia di un ordinamento multiplo con NULLS LAST',
                anatomyLines: [
                    {
                        tokens: [
                            {
                                id: 'ob-sel',
                                code: 'SELECT prodotto, categoria, valutazione FROM catalogo',
                                role: 'Sorgente e proiezione',
                                description: 'Legge le righe dalla tabella catalogo e seleziona le colonne da mostrare.',
                                color: 'slate',
                            },
                        ],
                    },
                    {
                        tokens: [
                            {
                                id: 'ob-kw',
                                code: 'ORDER BY',
                                role: 'Clausola di ordinamento',
                                description: 'Riordina il risultato finale secondo uno o più criteri elencati da sinistra a destra.',
                                color: 'emerald',
                            },
                            {
                                id: 'ob-c1',
                                code: 'categoria ASC',
                                role: 'Primo criterio (crescente)',
                                description: 'Ordina prima alfabeticamente dalla A alla Z. ASC è il comportamento predefinito se omesso.',
                                color: 'sky',
                            },
                            {
                                id: 'ob-c2',
                                code: ', valutazione DESC',
                                role: 'Secondo criterio (decrescente)',
                                description: 'A parità di categoria, ordina dalla valutazione più alta alla più bassa.',
                                color: 'amber',
                            },
                            {
                                id: 'ob-nulls',
                                code: 'NULLS LAST',
                                role: 'Posizione dei valori NULL',
                                description: 'In PostgreSQL, DESC mette i NULL in cima (NULLS FIRST) di default: NULLS LAST li spinge in fondo.',
                                color: 'purple',
                            },
                        ],
                        suffix: ';',
                    },
                ],
                frames: [
                    {
                        badge: 'Step 1 · Ordinamento su più colonne (ASC / DESC)',
                        caption:
                            'PostgreSQL raggruppa prima per categoria in ordine alfabetico (Accessori → Audio → Video) e, a parità di categoria, ordina dal prezzo più alto al più basso.',
                        commandSql:
                            'SELECT prodotto, categoria, prezzo FROM catalogo ORDER BY categoria ASC, prezzo DESC;',
                        scene: {
                            kind: 'table-flow',
                            tableName: 'catalogo',
                            columns: [
                                { key: 'prodotto', label: 'prodotto' },
                                { key: 'categoria', label: 'categoria', highlight: 'selected' },
                                { key: 'prezzo', label: 'prezzo', highlight: 'selected' },
                                { key: 'valutazione', label: 'valutazione', highlight: 'dimmed' },
                            ],
                            rows: [
                                { id: '1', status: 'matched', cells: { prodotto: 'Cuffie Studio', categoria: 'Audio', prezzo: '149.00', valutazione: '4.8' } },
                                { id: '2', status: 'matched', cells: { prodotto: 'Microfono USB', categoria: 'Audio', prezzo: '89.00', valutazione: '4.5' } },
                                { id: '3', status: 'matched', cells: { prodotto: 'Webcam 4K', categoria: 'Video', prezzo: '129.00', valutazione: 'NULL' } },
                                { id: '4', status: 'matched', cells: { prodotto: 'Lampada LED', categoria: 'Accessori', prezzo: '39.00', valutazione: '4.2' } },
                                { id: '5', status: 'matched', cells: { prodotto: 'Speaker Mini', categoria: 'Audio', prezzo: '59.00', valutazione: '4.5' } },
                                { id: '6', status: 'matched', cells: { prodotto: 'Trepiede Pro', categoria: 'Video', prezzo: '49.00', valutazione: '4.9' } },
                            ],
                            outputTitle: 'Risultato ordinato (categoria A→Z, poi prezzo alto→basso)',
                            outputColumns: ['prodotto', 'categoria', 'prezzo'],
                            outputRows: [
                                { prodotto: 'Lampada LED', categoria: 'Accessori', prezzo: '39.00' },
                                { prodotto: 'Cuffie Studio', categoria: 'Audio', prezzo: '149.00' },
                                { prodotto: 'Microfono USB', categoria: 'Audio', prezzo: '89.00' },
                                { prodotto: 'Speaker Mini', categoria: 'Audio', prezzo: '59.00' },
                                { prodotto: 'Webcam 4K', categoria: 'Video', prezzo: '129.00' },
                                { prodotto: 'Trepiede Pro', categoria: 'Video', prezzo: '49.00' },
                            ],
                        },
                    },
                    {
                        badge: 'Step 2 · Attenzione ai NULL con DESC',
                        caption:
                            'In PostgreSQL i valori NULL sono considerati "più grandi" di qualsiasi valore: ordinando in modo decrescente (DESC), Webcam 4K (NULL) finisce al primo posto!',
                        commandSql: 'SELECT prodotto, valutazione FROM catalogo ORDER BY valutazione DESC;',
                        scene: {
                            kind: 'table-flow',
                            tableName: 'catalogo',
                            columns: [
                                { key: 'prodotto', label: 'prodotto', highlight: 'selected' },
                                { key: 'categoria', label: 'categoria', highlight: 'dimmed' },
                                { key: 'valutazione', label: 'valutazione', highlight: 'selected' },
                            ],
                            rows: [
                                { id: '1', status: 'normal', cells: { prodotto: 'Cuffie Studio', categoria: 'Audio', valutazione: '4.8' } },
                                { id: '2', status: 'normal', cells: { prodotto: 'Microfono USB', categoria: 'Audio', valutazione: '4.5' } },
                                { id: '3', status: 'matched', cells: { prodotto: 'Webcam 4K', categoria: 'Video', valutazione: 'NULL' } },
                                { id: '4', status: 'normal', cells: { prodotto: 'Lampada LED', categoria: 'Accessori', valutazione: '4.2' } },
                                { id: '5', status: 'normal', cells: { prodotto: 'Speaker Mini', categoria: 'Audio', valutazione: '4.5' } },
                                { id: '6', status: 'normal', cells: { prodotto: 'Trepiede Pro', categoria: 'Video', valutazione: '4.9' } },
                            ],
                            note: 'Default PostgreSQL: ASC applica NULLS LAST, mentre DESC applica NULLS FIRST!',
                            outputTitle: 'Risultato con DESC predefinito (NULL in cima)',
                            outputColumns: ['prodotto', 'valutazione'],
                            outputRows: [
                                { prodotto: 'Webcam 4K', valutazione: 'NULL' },
                                { prodotto: 'Trepiede Pro', valutazione: '4.9' },
                                { prodotto: 'Cuffie Studio', valutazione: '4.8' },
                                { prodotto: 'Microfono USB', valutazione: '4.5' },
                                { prodotto: 'Speaker Mini', valutazione: '4.5' },
                                { prodotto: 'Lampada LED', valutazione: '4.2' },
                            ],
                        },
                    },
                    {
                        badge: 'Step 3 · Spingere i NULL in fondo (NULLS LAST)',
                        caption:
                            'Aggiungendo NULLS LAST alla clausola ORDER BY, Trepiede Pro (4.9) conquista la prima posizione e Webcam 4K (NULL) viene spostata in fondo alla classifica.',
                        commandSql:
                            'SELECT prodotto, valutazione FROM catalogo ORDER BY valutazione DESC NULLS LAST;',
                        scene: {
                            kind: 'table-flow',
                            tableName: 'catalogo',
                            columns: [
                                { key: 'prodotto', label: 'prodotto', highlight: 'selected' },
                                { key: 'categoria', label: 'categoria', highlight: 'dimmed' },
                                { key: 'valutazione', label: 'valutazione', highlight: 'selected' },
                            ],
                            rows: [
                                { id: '1', status: 'matched', cells: { prodotto: 'Cuffie Studio', categoria: 'Audio', valutazione: '4.8' } },
                                { id: '2', status: 'matched', cells: { prodotto: 'Microfono USB', categoria: 'Audio', valutazione: '4.5' } },
                                { id: '3', status: 'dimmed', cells: { prodotto: 'Webcam 4K', categoria: 'Video', valutazione: 'NULL' } },
                                { id: '4', status: 'matched', cells: { prodotto: 'Lampada LED', categoria: 'Accessori', valutazione: '4.2' } },
                                { id: '5', status: 'matched', cells: { prodotto: 'Speaker Mini', categoria: 'Audio', valutazione: '4.5' } },
                                { id: '6', status: 'matched', cells: { prodotto: 'Trepiede Pro', categoria: 'Video', valutazione: '4.9' } },
                            ],
                            outputTitle: 'Risultato con NULLS LAST (classifica corretta)',
                            outputColumns: ['prodotto', 'valutazione'],
                            outputRows: [
                                { prodotto: 'Trepiede Pro', valutazione: '4.9' },
                                { prodotto: 'Cuffie Studio', valutazione: '4.8' },
                                { prodotto: 'Microfono USB', valutazione: '4.5' },
                                { prodotto: 'Speaker Mini', valutazione: '4.5' },
                                { prodotto: 'Lampada LED', valutazione: '4.2' },
                                { prodotto: 'Webcam 4K', valutazione: 'NULL' },
                            ],
                        },
                    },
                ],
            },
            {
                id: 'limit-offset',
                label: 'LIMIT & OFFSET',
                title: '2. LIMIT e OFFSET — Paginare i risultati',
                explanation:
                    'Quando una tabella contiene centinaia o milioni di righe non conviene mostrarle tutte insieme. LIMIT imposta il numero massimo di righe da restituire, mentre OFFSET dice quante righe saltare dall’inizio: insieme realizzano la paginazione.',
                anatomyTitle: 'Anatomia della paginazione SQL',
                anatomyLines: [
                    {
                        tokens: [
                            {
                                id: 'lo-sel',
                                code: 'SELECT prodotto, prezzo FROM catalogo',
                                role: 'Dati da mostrare',
                                description: 'Estrae nome e prezzo dei prodotti del catalogo.',
                                color: 'slate',
                            },
                        ],
                    },
                    {
                        tokens: [
                            {
                                id: 'lo-ob',
                                code: 'ORDER BY prezzo DESC',
                                role: 'Ordine deterministico',
                                description: 'Fissa l’ordine delle righe prima del taglio: indispensabile perché le pagine restino coerenti.',
                                color: 'sky',
                            },
                            {
                                id: 'lo-lim',
                                code: 'LIMIT 2',
                                role: 'Dimensione pagina',
                                description: 'Restituisce al massimo 2 righe per chiamata.',
                                color: 'emerald',
                            },
                            {
                                id: 'lo-off',
                                code: 'OFFSET 2',
                                role: 'Righe da saltare',
                                description: 'Salta le prime 2 righe (Pagina 1) per iniziare dalla terza riga (Pagina 2).',
                                color: 'amber',
                            },
                        ],
                        suffix: ';',
                    },
                ],
                frames: [
                    {
                        badge: 'Step 1 · Ordine completo prima del taglio',
                        caption:
                            'Prima di applicare LIMIT o OFFSET, PostgreSQL ordina tutte le 6 righe dal prezzo più alto (149.00) al più basso (39.00).',
                        commandSql: 'SELECT prodotto, prezzo FROM catalogo ORDER BY prezzo DESC;',
                        scene: {
                            kind: 'table-flow',
                            tableName: 'catalogo (ordinata per prezzo DESC)',
                            columns: [
                                { key: 'pos', label: '#' },
                                { key: 'prodotto', label: 'prodotto', highlight: 'selected' },
                                { key: 'prezzo', label: 'prezzo', highlight: 'selected' },
                            ],
                            rows: [
                                { id: '1', status: 'normal', cells: { pos: '1', prodotto: 'Cuffie Studio', prezzo: '149.00' } },
                                { id: '2', status: 'normal', cells: { pos: '2', prodotto: 'Webcam 4K', prezzo: '129.00' } },
                                { id: '3', status: 'normal', cells: { pos: '3', prodotto: 'Microfono USB', prezzo: '89.00' } },
                                { id: '4', status: 'normal', cells: { pos: '4', prodotto: 'Speaker Mini', prezzo: '59.00' } },
                                { id: '5', status: 'normal', cells: { pos: '5', prodotto: 'Trepiede Pro', prezzo: '49.00' } },
                                { id: '6', status: 'normal', cells: { pos: '6', prodotto: 'Lampada LED', prezzo: '39.00' } },
                            ],
                        },
                    },
                    {
                        badge: 'Step 2 · Pagina 1 (LIMIT 2)',
                        caption:
                            'Con LIMIT 2 (equivalente a LIMIT 2 OFFSET 0) PostgreSQL prende solo le prime 2 righe della lista ordinata e scarta tutte le successive.',
                        commandSql: 'SELECT prodotto, prezzo FROM catalogo ORDER BY prezzo DESC LIMIT 2;',
                        scene: {
                            kind: 'table-flow',
                            tableName: 'catalogo (ordinata per prezzo DESC)',
                            columns: [
                                { key: 'pos', label: '#' },
                                { key: 'prodotto', label: 'prodotto', highlight: 'selected' },
                                { key: 'prezzo', label: 'prezzo', highlight: 'selected' },
                            ],
                            rows: [
                                { id: '1', status: 'matched', cells: { pos: '1', prodotto: 'Cuffie Studio', prezzo: '149.00' } },
                                { id: '2', status: 'matched', cells: { pos: '2', prodotto: 'Webcam 4K', prezzo: '129.00' } },
                                { id: '3', status: 'dimmed', cells: { pos: '3', prodotto: 'Microfono USB', prezzo: '89.00' } },
                                { id: '4', status: 'dimmed', cells: { pos: '4', prodotto: 'Speaker Mini', prezzo: '59.00' } },
                                { id: '5', status: 'dimmed', cells: { pos: '5', prodotto: 'Trepiede Pro', prezzo: '49.00' } },
                                { id: '6', status: 'dimmed', cells: { pos: '6', prodotto: 'Lampada LED', prezzo: '39.00' } },
                            ],
                            outputTitle: 'Pagina 1 — Prime 2 righe (LIMIT 2)',
                            outputColumns: ['prodotto', 'prezzo'],
                            outputRows: [
                                { prodotto: 'Cuffie Studio', prezzo: '149.00' },
                                { prodotto: 'Webcam 4K', prezzo: '129.00' },
                            ],
                        },
                    },
                    {
                        badge: 'Step 3 · Pagina 2 (LIMIT 2 OFFSET 2)',
                        caption:
                            'Con OFFSET 2 vengono saltate le 2 righe della prima pagina; LIMIT 2 estrae quindi le posizioni 3 e 4 (Microfono USB e Speaker Mini).',
                        commandSql:
                            'SELECT prodotto, prezzo FROM catalogo ORDER BY prezzo DESC LIMIT 2 OFFSET 2;',
                        scene: {
                            kind: 'table-flow',
                            tableName: 'catalogo (ordinata per prezzo DESC)',
                            columns: [
                                { key: 'pos', label: '#' },
                                { key: 'prodotto', label: 'prodotto', highlight: 'selected' },
                                { key: 'prezzo', label: 'prezzo', highlight: 'selected' },
                            ],
                            rows: [
                                { id: '1', status: 'dimmed', cells: { pos: '1', prodotto: 'Cuffie Studio', prezzo: '149.00' } },
                                { id: '2', status: 'dimmed', cells: { pos: '2', prodotto: 'Webcam 4K', prezzo: '129.00' } },
                                { id: '3', status: 'matched', cells: { pos: '3', prodotto: 'Microfono USB', prezzo: '89.00' } },
                                { id: '4', status: 'matched', cells: { pos: '4', prodotto: 'Speaker Mini', prezzo: '59.00' } },
                                { id: '5', status: 'dimmed', cells: { pos: '5', prodotto: 'Trepiede Pro', prezzo: '49.00' } },
                                { id: '6', status: 'dimmed', cells: { pos: '6', prodotto: 'Lampada LED', prezzo: '39.00' } },
                            ],
                            note: 'Formula paginazione: OFFSET = (numero_pagina - 1) × LIMIT. Per la pagina 3 useresti LIMIT 2 OFFSET 4.',
                            outputTitle: 'Pagina 2 — Saltate 2, prese 2 (LIMIT 2 OFFSET 2)',
                            outputColumns: ['prodotto', 'prezzo'],
                            outputRows: [
                                { prodotto: 'Microfono USB', prezzo: '89.00' },
                                { prodotto: 'Speaker Mini', prezzo: '59.00' },
                            ],
                        },
                    },
                ],
            },
            {
                id: 'distinct',
                label: 'DISTINCT',
                title: '3. DISTINCT — Rimuovere i duplicati nel risultato',
                explanation:
                    'Una normale SELECT restituisce una riga per ogni tupla trovata, anche se il valore proiettato si ripete più volte. Aggiungendo DISTINCT subito dopo SELECT, PostgreSQL elimina le righe duplicate dal risultato finale.',
                anatomyTitle: 'Anatomia di una SELECT DISTINCT',
                anatomyLines: [
                    {
                        tokens: [
                            {
                                id: 'di-sel',
                                code: 'SELECT',
                                role: 'Proiezione',
                                description: 'Indica quali colonne comporranno il risultato.',
                                color: 'slate',
                            },
                            {
                                id: 'di-kw',
                                code: 'DISTINCT',
                                role: 'Deduplicazione',
                                description: 'Comprime le righe con valori identici nelle colonne selezionate mantenendone una sola copia.',
                                color: 'purple',
                            },
                            {
                                id: 'di-col',
                                code: 'categoria',
                                role: 'Colonna proiettata',
                                description: 'Se elenchi più colonne, DISTINCT valuta l’intera combinazione di tutte le colonne scelte.',
                                color: 'emerald',
                            },
                            {
                                id: 'di-from',
                                code: 'FROM catalogo',
                                role: 'Tabella sorgente',
                                description: 'Legge tutte le righe della tabella catalogo senza modificarla sul disco.',
                                color: 'sky',
                            },
                            {
                                id: 'di-ob',
                                code: 'ORDER BY categoria ASC',
                                role: 'Ordine alfabetico',
                                description: 'Presenta i valori unici in ordine pulito dalla A alla Z.',
                                color: 'amber',
                            },
                        ],
                        suffix: ';',
                    },
                ],
                frames: [
                    {
                        badge: 'Step 1 · Senza DISTINCT: tutte le occorrenze',
                        caption:
                            'Senza DISTINCT, la colonna categoria viene restituita 6 volte: "Audio" compare 3 volte e "Video" 2 volte.',
                        commandSql: 'SELECT categoria FROM catalogo;',
                        scene: {
                            kind: 'table-flow',
                            tableName: 'catalogo',
                            columns: [
                                { key: 'prodotto', label: 'prodotto', highlight: 'dimmed' },
                                { key: 'categoria', label: 'categoria', highlight: 'selected' },
                                { key: 'prezzo', label: 'prezzo', highlight: 'dimmed' },
                            ],
                            rows: [
                                { id: '1', status: 'matched', cells: { prodotto: 'Cuffie Studio', categoria: 'Audio', prezzo: '149.00' } },
                                { id: '2', status: 'matched', cells: { prodotto: 'Microfono USB', categoria: 'Audio', prezzo: '89.00' } },
                                { id: '3', status: 'matched', cells: { prodotto: 'Webcam 4K', categoria: 'Video', prezzo: '129.00' } },
                                { id: '4', status: 'matched', cells: { prodotto: 'Lampada LED', categoria: 'Accessori', prezzo: '39.00' } },
                                { id: '5', status: 'matched', cells: { prodotto: 'Speaker Mini', categoria: 'Audio', prezzo: '59.00' } },
                                { id: '6', status: 'matched', cells: { prodotto: 'Trepiede Pro', categoria: 'Video', prezzo: '49.00' } },
                            ],
                            note: 'Audio compare 3 volte e Video 2 volte: la SELECT standard mantiene una riga per ogni tupla della tabella.',
                            outputTitle: 'Risultato con duplicati (6 righe)',
                            outputColumns: ['categoria'],
                            outputRows: [
                                { categoria: 'Audio' },
                                { categoria: 'Audio' },
                                { categoria: 'Video' },
                                { categoria: 'Accessori' },
                                { categoria: 'Audio' },
                                { categoria: 'Video' },
                            ],
                        },
                    },
                    {
                        badge: 'Step 2 · Con DISTINCT su una colonna',
                        caption:
                            'DISTINCT scarta le ripetizioni di "Audio" e "Video" restituendo una sola riga per ciascuna categoria unica (la tabella catalogo resta intatta).',
                        commandSql: 'SELECT DISTINCT categoria FROM catalogo ORDER BY categoria ASC;',
                        scene: {
                            kind: 'table-flow',
                            tableName: 'catalogo',
                            columns: [
                                { key: 'prodotto', label: 'prodotto', highlight: 'dimmed' },
                                { key: 'categoria', label: 'categoria', highlight: 'selected' },
                                { key: 'prezzo', label: 'prezzo', highlight: 'dimmed' },
                            ],
                            rows: [
                                { id: '1', status: 'matched', cells: { prodotto: 'Cuffie Studio', categoria: 'Audio', prezzo: '149.00' } },
                                { id: '2', status: 'dimmed', cells: { prodotto: 'Microfono USB', categoria: 'Audio', prezzo: '89.00' } },
                                { id: '3', status: 'matched', cells: { prodotto: 'Webcam 4K', categoria: 'Video', prezzo: '129.00' } },
                                { id: '4', status: 'matched', cells: { prodotto: 'Lampada LED', categoria: 'Accessori', prezzo: '39.00' } },
                                { id: '5', status: 'dimmed', cells: { prodotto: 'Speaker Mini', categoria: 'Audio', prezzo: '59.00' } },
                                { id: '6', status: 'dimmed', cells: { prodotto: 'Trepiede Pro', categoria: 'Video', prezzo: '49.00' } },
                            ],
                            outputTitle: 'Categorie uniche ordinate (3 righe)',
                            outputColumns: ['categoria'],
                            outputRows: [
                                { categoria: 'Accessori' },
                                { categoria: 'Audio' },
                                { categoria: 'Video' },
                            ],
                        },
                    },
                    {
                        badge: 'Step 3 · DISTINCT su più colonne (coppie uniche)',
                        caption:
                            'Con due colonne, DISTINCT rimuove solo le righe identiche in entrambe: qui Microfono USB e Speaker Mini condividono (Audio, 4.5), quindi una delle due viene fusa.',
                        commandSql:
                            'SELECT DISTINCT categoria, valutazione FROM catalogo ORDER BY categoria ASC, valutazione ASC;',
                        scene: {
                            kind: 'table-flow',
                            tableName: 'catalogo',
                            columns: [
                                { key: 'prodotto', label: 'prodotto', highlight: 'dimmed' },
                                { key: 'categoria', label: 'categoria', highlight: 'selected' },
                                { key: 'valutazione', label: 'valutazione', highlight: 'selected' },
                            ],
                            rows: [
                                { id: '1', status: 'matched', cells: { prodotto: 'Cuffie Studio', categoria: 'Audio', valutazione: '4.8' } },
                                { id: '2', status: 'matched', cells: { prodotto: 'Microfono USB', categoria: 'Audio', valutazione: '4.5' } },
                                { id: '3', status: 'matched', cells: { prodotto: 'Webcam 4K', categoria: 'Video', valutazione: 'NULL' } },
                                { id: '4', status: 'matched', cells: { prodotto: 'Lampada LED', categoria: 'Accessori', valutazione: '4.2' } },
                                { id: '5', status: 'dimmed', cells: { prodotto: 'Speaker Mini', categoria: 'Audio', valutazione: '4.5' } },
                                { id: '6', status: 'matched', cells: { prodotto: 'Trepiede Pro', categoria: 'Video', valutazione: '4.9' } },
                            ],
                            note: 'DISTINCT agisce sull’intera combinazione delle colonne selezionate: da 6 righe si passa a 5 coppie uniche.',
                            outputTitle: 'Coppie (categoria, valutazione) uniche (5 righe)',
                            outputColumns: ['categoria', 'valutazione'],
                            outputRows: [
                                { categoria: 'Accessori', valutazione: '4.2' },
                                { categoria: 'Audio', valutazione: '4.5' },
                                { categoria: 'Audio', valutazione: '4.8' },
                                { categoria: 'Video', valutazione: '4.9' },
                                { categoria: 'Video', valutazione: 'NULL' },
                            ],
                        },
                    },
                ],
            },
            {
                id: 'distinct-on',
                label: 'DISTINCT ON',
                title: '4. DISTINCT ON — Una riga rappresentativa per gruppo (PostgreSQL)',
                explanation:
                    'DISTINCT ON (...) è un’estensione specifica di PostgreSQL: mantiene una sola riga per ogni valore della colonna indicata tra parentesi, lasciandoti però leggere anche le altre colonne della stessa riga. Regola obbligatoria di PostgreSQL: la clausola ORDER BY deve iniziare con la stessa colonna usata in DISTINCT ON (...), seguita dal criterio che decide quale riga vince in ciascun gruppo (es. prezzo DESC per estrarre il prodotto più costoso di ogni categoria).',
                anatomyTitle: 'Anatomia di SELECT DISTINCT ON (PostgreSQL)',
                anatomyLines: [
                    {
                        tokens: [
                            {
                                id: 'don-sel',
                                code: 'SELECT',
                                role: 'Proiezione',
                                description: 'Avvia la lettura delle colonne da restituire nel risultato finale.',
                                color: 'slate',
                            },
                            {
                                id: 'don-kw',
                                code: 'DISTINCT ON (categoria)',
                                role: 'Una riga per gruppo',
                                description: 'Estensione specifica di PostgreSQL: tiene solo la prima riga incontrata per ogni valore unico di categoria.',
                                color: 'purple',
                            },
                            {
                                id: 'don-cols',
                                code: 'categoria, prodotto, prezzo',
                                role: 'Colonne della riga scelta',
                                description: 'A differenza del classico DISTINCT, puoi leggere anche prodotto e prezzo della riga vincitrice.',
                                color: 'emerald',
                            },
                        ],
                    },
                    {
                        tokens: [
                            {
                                id: 'don-from',
                                code: 'FROM catalogo',
                                role: 'Tabella sorgente',
                                description: 'Legge le 6 righe dalla tabella catalogo senza modificarla sul disco.',
                                color: 'sky',
                            },
                            {
                                id: 'don-ob1',
                                code: 'ORDER BY categoria ASC',
                                role: 'Primo criterio obbligatorio',
                                description: 'Regola di PostgreSQL: ORDER BY deve iniziare con la stessa colonna indicata in DISTINCT ON (categoria).',
                                color: 'amber',
                            },
                            {
                                id: 'don-ob2',
                                code: ', prezzo DESC',
                                role: 'Criterio di vittoria',
                                description: 'All’interno di ogni categoria mette per primo il prodotto più costoso, così DISTINCT ON sceglie esattamente quello.',
                                color: 'emerald',
                            },
                        ],
                        suffix: ';',
                    },
                ],
                frames: [
                    {
                        badge: 'Step 1 · Ordina per categoria e prezzo prima di scegliere',
                        caption:
                            'PostgreSQL raggruppa le righe ordinandole per categoria (Accessori, Audio, Video) e, dentro ogni categoria, dal prezzo più alto al più basso. Audio ha 3 candidati e Video ne ha 2.',
                        commandSql:
                            'SELECT categoria, prodotto, prezzo FROM catalogo ORDER BY categoria ASC, prezzo DESC;',
                        scene: {
                            kind: 'table-flow',
                            tableName: 'catalogo (ordinata per categoria ASC, prezzo DESC)',
                            columns: [
                                { key: 'categoria', label: 'categoria', highlight: 'selected' },
                                { key: 'prodotto', label: 'prodotto', highlight: 'selected' },
                                { key: 'prezzo', label: 'prezzo', highlight: 'selected' },
                            ],
                            rows: [
                                { id: '1', status: 'normal', cells: { categoria: 'Accessori', prodotto: 'Lampada LED', prezzo: '39.00' } },
                                { id: '2', status: 'normal', cells: { categoria: 'Audio', prodotto: 'Cuffie Studio', prezzo: '149.00' } },
                                { id: '3', status: 'normal', cells: { categoria: 'Audio', prodotto: 'Microfono USB', prezzo: '89.00' } },
                                { id: '4', status: 'normal', cells: { categoria: 'Audio', prodotto: 'Speaker Mini', prezzo: '59.00' } },
                                { id: '5', status: 'normal', cells: { categoria: 'Video', prodotto: 'Webcam 4K', prezzo: '129.00' } },
                                { id: '6', status: 'normal', cells: { categoria: 'Video', prodotto: 'Trepiede Pro', prezzo: '49.00' } },
                            ],
                            note: 'Regola obbligatoria: senza ORDER BY categoria ..., PostgreSQL restituisce errore; aggiungendo prezzo DESC decidi quale riga vince in ogni categoria.',
                        },
                    },
                    {
                        badge: 'Step 2 · DISTINCT ON tiene la prima riga di ogni categoria',
                        caption:
                            'DISTINCT ON (categoria) conserva solo la prima riga incontrata per ogni categoria e scarta le altre: ottieni Lampada LED (39.00), Cuffie Studio (149.00) e Webcam 4K (129.00).',
                        commandSql:
                            'SELECT DISTINCT ON (categoria) categoria, prodotto, prezzo FROM catalogo ORDER BY categoria ASC, prezzo DESC;',
                        scene: {
                            kind: 'table-flow',
                            tableName: 'catalogo (ordinata per categoria ASC, prezzo DESC)',
                            columns: [
                                { key: 'categoria', label: 'categoria', highlight: 'selected' },
                                { key: 'prodotto', label: 'prodotto', highlight: 'selected' },
                                { key: 'prezzo', label: 'prezzo', highlight: 'selected' },
                            ],
                            rows: [
                                { id: '1', status: 'matched', cells: { categoria: 'Accessori', prodotto: 'Lampada LED', prezzo: '39.00' } },
                                { id: '2', status: 'matched', cells: { categoria: 'Audio', prodotto: 'Cuffie Studio', prezzo: '149.00' } },
                                { id: '3', status: 'dimmed', cells: { categoria: 'Audio', prodotto: 'Microfono USB', prezzo: '89.00' } },
                                { id: '4', status: 'dimmed', cells: { categoria: 'Audio', prodotto: 'Speaker Mini', prezzo: '59.00' } },
                                { id: '5', status: 'matched', cells: { categoria: 'Video', prodotto: 'Webcam 4K', prezzo: '129.00' } },
                                { id: '6', status: 'dimmed', cells: { categoria: 'Video', prodotto: 'Trepiede Pro', prezzo: '49.00' } },
                            ],
                            note: 'Microfono USB, Speaker Mini e Trepiede Pro vengono scartati perché seguono una riga già selezionata per la stessa categoria.',
                            outputTitle: 'Prodotto più costoso per categoria (3 righe)',
                            outputColumns: ['categoria', 'prodotto', 'prezzo'],
                            outputRows: [
                                { categoria: 'Accessori', prodotto: 'Lampada LED', prezzo: '39.00' },
                                { categoria: 'Audio', prodotto: 'Cuffie Studio', prezzo: '149.00' },
                                { categoria: 'Video', prodotto: 'Webcam 4K', prezzo: '129.00' },
                            ],
                        },
                    },
                ],
            },
        ],
        summaryItems: [
            {
                command: 'ORDER BY col1 ASC, col2 DESC',
                effect: 'Ordina il risultato in modo crescente (ASC, predefinito) o decrescente (DESC) usando più criteri in cascata.',
            },
            {
                command: 'NULLS FIRST / NULLS LAST',
                effect: 'Decide esplicitamente se i valori NULL compaiono in cima o in fondo all’ordinamento.',
            },
            {
                command: 'LIMIT n OFFSET m',
                effect: 'Salta le prime m righe e restituisce al massimo n righe: è la base della paginazione.',
            },
            {
                command: 'SELECT DISTINCT col1, ...',
                effect: 'Elimina le righe duplicate dalla proiezione finale mantenendo solo combinazioni uniche.',
            },
            {
                command: 'SELECT DISTINCT ON (col)',
                effect: 'Estensione PostgreSQL: tiene una sola riga per ogni valore di col (ORDER BY deve iniziare con col).',
            },
        ],
        goldenRule:
            'ORDER BY, LIMIT e OFFSET vengono applicati alla fine sul risultato già filtrato e proiettato: abbina sempre ORDER BY a LIMIT/OFFSET per ottenere pagine stabili e prevedibili.',
    },

    // =========================================================================
    // FASE 2.1 — STRUTTURA (DDL): CREATE, ALTER, DROP
    // =========================================================================
    'ddl-basics': {
        conceptId: 'ddl-basics',
        phaseLabel: 'Fase 2 · Struttura (DDL) & Dati (DML)',
        title: 'Struttura (DDL): Creare e Modificare Tabelle',
        subtitle: 'Impara i comandi di Struttura (DDL — Data Definition Language) per progettare lo scheletro del database: scegliere i tipi di dato, creare una tabella, aggiungere, modificare o rimuovere colonne ed eliminarla.',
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
                id: 'alter-col-type',
                label: 'ALTER TYPE',
                title: '4. ALTER TABLE ALTER COLUMN TYPE — Cambiare il tipo di una colonna',
                explanation:
                    'Quando un requisito cambia (per esempio un titolo che può superare i 100 caratteri), non serve cancellare e ricreare la tabella: con ALTER TABLE ... ALTER COLUMN ... TYPE cambi il tipo di dato di una colonna esistente senza perdere i dati già salvati.',
                anatomyTitle: 'Anatomia di ALTER COLUMN TYPE',
                anatomyLines: [
                    {
                        tokens: [
                            { id: 'at-tbl', code: 'ALTER TABLE libri', role: 'Tabella bersaglio', description: 'Apre la struttura della tabella libri per modificarne una colonna esistente.', color: 'emerald' },
                            { id: 'at-col', code: 'ALTER COLUMN titolo', role: 'Colonna da aggiornare', description: 'Specifica la colonna di cui vuoi cambiare il tipo di dato.', color: 'purple' },
                            { id: 'at-type', code: 'TYPE TEXT', role: 'Nuovo tipo di dato', description: 'Estende titolo da VARCHAR(100) a TEXT (lunghezza libera), conservando intatti i valori esistenti.', color: 'sky' },
                        ],
                        suffix: ';',
                    },
                ],
                frames: [
                    {
                        badge: 'Step 1 · Tipo attuale: VARCHAR(100)',
                        caption: 'La colonna titolo ha un limite di 100 caratteri (VARCHAR(100)). Un titolo più lungo verrebbe rifiutato da PostgreSQL.',
                        scene: {
                            kind: 'schema-skeleton',
                            tableName: 'libri',
                            columns: [
                                { name: 'id', type: 'INT', isPk: true, placeholder: '1, 2' },
                                { name: 'titolo', type: 'VARCHAR(100)', placeholder: 'max 100 car.' },
                                { name: 'autore', type: 'VARCHAR(60)', placeholder: 'R. Martin…' },
                                { name: 'anno', type: 'INT', placeholder: '2008…' },
                            ],
                        },
                    },
                    {
                        badge: 'Step 2 · Tipo aggiornato a TEXT',
                        caption: 'ALTER COLUMN titolo TYPE TEXT converte il tipo sul posto senza toccare le altre colonne né perdere le righe già salvate. Nota: estendere VARCHAR(100) a TEXT è sempre sicuro; per conversioni non automatiche (es. testo in numero) si aggiunge la clausola USING.',
                        commandSql: 'ALTER TABLE libri ALTER COLUMN titolo TYPE TEXT;',
                        scene: {
                            kind: 'schema-skeleton',
                            tableName: 'libri',
                            columns: [
                                { name: 'id', type: 'INT', isPk: true, placeholder: '1, 2' },
                                { name: 'titolo', type: 'TEXT', placeholder: 'lunghezza libera', status: 'modified' },
                                { name: 'autore', type: 'VARCHAR(60)', placeholder: 'R. Martin…' },
                                { name: 'anno', type: 'INT', placeholder: '2008…' },
                            ],
                        },
                    },
                ],
            },
            {
                id: 'drop-col',
                label: 'DROP COLUMN',
                title: '5. ALTER TABLE DROP COLUMN — Rimuovere una colonna',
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
                title: '6. DROP TABLE — Eliminare l’intera tabella',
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
            { command: 'ALTER TABLE ... ALTER COLUMN ... TYPE', effect: 'Cambia il tipo di dato di una colonna esistente senza ricreare la tabella.' },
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
        title: 'Chiave Primaria (PK) e Vincoli (NOT NULL, UNIQUE, CHECK)',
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
                        caption: 'Con SERIAL (o GENERATED BY DEFAULT AS IDENTITY) Postgres accetta un id passato a mano, ma lo scudo PRIMARY KEY blocca subito id = 1 duplicato (e qualsiasi NULL) restituendo il codice SQLSTATE (il codice di errore standard a 5 caratteri di PostgreSQL, qui 23505). Con GENERATED ALWAYS AS IDENTITY l’id esplicito verrebbe bloccato ancora prima.',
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
                            reason: 'Chiave primaria duplicata: id = 1 appartiene già a Gabriella. Inoltre una PRIMARY KEY non accetta mai NULL.',
                            existingColumns: ['id', 'nome'],
                            existingRows: [
                                { cells: { id: '1', nome: 'Gabriella' }, highlight: 'conflict' },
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
                            { id: 'nn', code: 'NOT NULL', role: 'Campo obbligatorio', description: 'Se provi a inserire NULL o ometti la colonna, PostgreSQL blocca la scrittura restituendo il codice di errore standard a 5 caratteri SQLSTATE 23502.', color: 'rose' },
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
                        commandSql: "INSERT INTO studenti (email, nome, eta) VALUES ('gabriella@mail.it', 'Gabriella', 22);",
                        scene: {
                            kind: 'constraint-gate',
                            tableName: 'studenti',
                            incomingValues: [
                                { col: 'email', val: 'gabriella@mail.it', highlight: 'ok' },
                                { col: 'nome', val: 'Gabriella', highlight: 'ok' },
                                { col: 'eta', val: '22', highlight: 'ok' },
                                { col: 'attivo', val: 'true (auto)', highlight: 'auto' },
                            ],
                            ruleLabel: 'NOT NULL + DEFAULT true',
                            verdict: 'pass',
                            reason: 'Tutti i campi obbligatori sono presenti e DEFAULT applica attivo = true.',
                            existingColumns: ['id', 'email', 'nome', 'eta', 'attivo'],
                            existingRows: [
                                {
                                    cells: { id: '1', email: 'gabriella@mail.it', nome: 'Gabriella', eta: '22', attivo: 'true' },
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
                    'UNIQUE impedisce che due righe abbiano lo stesso valore in una colonna (come email o codice fiscale). Per garantire questo controllo in modo rapido, PostgreSQL crea automaticamente un indice univoco sulla colonna (approfondiremo il funzionamento degli indici nella Fase 5). Nota — Chiave Primaria vs Chiave Logica: la Chiave Primaria (es. id numerico) è immutabile e serve internamente al database per collegare le tabelle, mentre una Chiave Logica (es. email testuale con vincolo UNIQUE) è usata dagli utenti per cercare o accedere, ma può cambiare nel tempo senza rompere i collegamenti interni.',
                anatomyTitle: 'Anatomia di UNIQUE',
                anatomyLines: [
                    {
                        tokens: [
                            { id: 'col', code: 'email VARCHAR(100)', role: 'Colonna email', description: 'Indirizzo email dello studente.', color: 'sky' },
                            { id: 'uq', code: 'UNIQUE', role: 'Vincolo di unicità', description: 'Respinge qualsiasi INSERT o UPDATE con una email già presente (SQLSTATE 23505) e crea automaticamente un indice univoco (approfondimento nella Fase 5).', color: 'purple' },
                            { id: 'nn', code: 'NOT NULL', role: 'Obbligatorio', description: 'Spesso combinato con UNIQUE per evitare email mancanti.', color: 'amber' },
                        ],
                    },
                ],
                frames: [
                    {
                        badge: 'Step 1 · Primo inserimento ok',
                        caption: 'gabriella@mail.it non esiste ancora in tabella: la riga entra senza problemi.',
                        commandSql: "INSERT INTO studenti (email, nome, eta) VALUES ('gabriella@mail.it', 'Gabriella', 22);",
                        scene: {
                            kind: 'constraint-gate',
                            tableName: 'studenti',
                            incomingValues: [
                                { col: 'email', val: 'gabriella@mail.it', highlight: 'ok' },
                                { col: 'nome', val: 'Gabriella' },
                                { col: 'eta', val: '22' },
                            ],
                            ruleLabel: 'UNIQUE (email)',
                            verdict: 'pass',
                            reason: 'Nessun duplicato trovato per "gabriella@mail.it".',
                            existingColumns: ['id', 'email', 'nome', 'eta'],
                            existingRows: [
                                { cells: { id: '1', email: 'gabriella@mail.it', nome: 'Gabriella', eta: '22' }, highlight: 'inserted' },
                            ],
                        },
                    },
                    {
                        badge: 'Step 2 · Email duplicata respinta',
                        caption: 'Se Marco prova a registrarsi con gabriella@mail.it, lo scudo UNIQUE blocca la scrittura.',
                        commandSql: "INSERT INTO studenti (email, nome, eta) VALUES ('gabriella@mail.it', 'Marco', 25);",
                        scene: {
                            kind: 'constraint-gate',
                            tableName: 'studenti',
                            incomingValues: [
                                { col: 'email', val: 'gabriella@mail.it', highlight: 'error' },
                                { col: 'nome', val: 'Marco' },
                                { col: 'eta', val: '25' },
                            ],
                            ruleLabel: 'UNIQUE (email)',
                            verdict: 'block',
                            sqlState: '23505',
                            reason: 'Chiave duplicata: "gabriella@mail.it" è già usata dalla riga id = 1.',
                            existingColumns: ['id', 'email', 'nome', 'eta'],
                            existingRows: [
                                { cells: { id: '1', email: 'gabriella@mail.it', nome: 'Gabriella', eta: '22' }, highlight: 'conflict' },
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
                        caption: 'Proviamo a inserire Diego con eta = 10: la regola (10 >= 14) è FALSA e PostgreSQL rifiuta la riga.',
                        commandSql: "INSERT INTO studenti (email, nome, eta) VALUES ('diego@mail.it', 'Diego', 10);",
                        scene: {
                            kind: 'constraint-gate',
                            tableName: 'studenti',
                            incomingValues: [
                                { col: 'email', val: 'diego@mail.it' },
                                { col: 'nome', val: 'Diego' },
                                { col: 'eta', val: '10', highlight: 'error' },
                            ],
                            ruleLabel: 'CHECK (eta >= 14)',
                            verdict: 'block',
                            sqlState: '23514',
                            reason: 'Condizione violata: 10 non è >= 14. Nessuna riga è stata inserita.',
                            existingColumns: ['id', 'email', 'nome', 'eta'],
                            existingRows: [
                                { cells: { id: '1', email: 'gabriella@mail.it', nome: 'Gabriella', eta: '22' }, highlight: 'normal' },
                            ],
                        },
                    },
                    {
                        badge: 'Step 2 · Test valido (eta = 18)',
                        caption: 'Correggendo eta = 18, la condizione (18 >= 14) è VERA e Diego viene salvato regolarmente.',
                        commandSql: "INSERT INTO studenti (email, nome, eta) VALUES ('diego@mail.it', 'Diego', 18);",
                        scene: {
                            kind: 'constraint-gate',
                            tableName: 'studenti',
                            incomingValues: [
                                { col: 'email', val: 'diego@mail.it', highlight: 'ok' },
                                { col: 'nome', val: 'Diego', highlight: 'ok' },
                                { col: 'eta', val: '18', highlight: 'ok' },
                            ],
                            ruleLabel: 'CHECK (eta >= 14)',
                            verdict: 'pass',
                            reason: '18 >= 14 è VERO: lo scudo approva il salvataggio.',
                            existingColumns: ['id', 'email', 'nome', 'eta'],
                            existingRows: [
                                { cells: { id: '1', email: 'gabriella@mail.it', nome: 'Gabriella', eta: '22' }, highlight: 'normal' },
                                { cells: { id: '2', email: 'diego@mail.it', nome: 'Diego', eta: '18' }, highlight: 'inserted' },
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
            { command: 'UNIQUE', effect: 'Vieta duplicati nella colonna (errore 23505) creando automaticamente un indice univoco (vedi Fase 5).' },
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
        subtitle: 'Scopri i comandi sui Dati (DML — Data Manipulation Language): come cambiano le righe in PostgreSQL, perché un UPDATE sposta il ctid — l’indirizzo fisico (pagina, posizione) della riga sul disco — tramite MVCC (controllo della concorrenza multi-versione) e come fare Upsert (UPDATE + INSERT).',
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
                        caption: 'La tabella contiene 3 prodotti con i rispettivi ctid, cioè l’indirizzo fisico (pagina, posizione) di ciascuna riga sul disco.',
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
                    'UPDATE modifica solo le righe filtrate dal WHERE. Approfondimento: grazie a MVCC (controllo della concorrenza multi-versione), in PostgreSQL un UPDATE non sovrascrive fisicamente la vecchia riga, ma ne crea una nuova versione spostandone il ctid — l’indirizzo fisico (pagina, posizione) della riga sul disco.',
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
                    'Un Upsert (fusione di UPDATE + INSERT) serve quando importi dati che potrebbero già esistere (es. stesso sku): ON CONFLICT intercetta il duplicato e trasforma l’INSERT in un UPDATE atomico senza generare errori.',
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

    // =========================================================================
    // FASE 3.1 — FOREIGN KEY, NORMALIZZAZIONE E AZIONI ON DELETE
    // =========================================================================
    'foreign-keys-cascade': {
        conceptId: 'foreign-keys-cascade',
        phaseLabel: 'Fase 3 · Relazioni',
        title: 'Chiavi Estere (FOREIGN KEY) e azioni ON DELETE',
        subtitle:
            'Separare i dati in più tabelle senza duplicazioni (Normalizzazione), collegarle in modo sicuro con REFERENCES e governare cosa accade quando si elimina una riga padre.',
        concepts: [
            {
                id: 'normalization-1n',
                label: 'Normalizzazione 1:N',
                title: '1. Normalizzazione e Relazioni Uno-a-Molti (1:N)',
                explanation:
                    'La Normalizzazione è la tecnica con cui si suddividono i dati in più tabelle dedicate per evitare la replica verticale: ripetere il testo "Ingegneria" su decine di righe di dipendenti porta a refusi ("Ingegnera") e rende lento rinominare un reparto. In una relazione Uno-a-Molti (1:N), una singola riga della tabella padre (dipartimenti) può essere collegata a molte righe delle tabelle figlie (dipendenti o progetti) tramite il suo id numerico.',
                anatomyTitle: 'Dal dato ripetuto alla separazione in due tabelle collegate',
                anatomyLines: [
                    {
                        tokens: [
                            {
                                id: 'norm-parent',
                                code: 'Tabella padre: dipartimenti (id, nome)',
                                role: 'Unica fonte di verità (lato 1)',
                                description:
                                    'Ogni dipartimento è salvato una sola volta. Se domani "Ingegneria" cambia nome in "Piattaforma", basta aggiornare 1 sola riga.',
                                color: 'emerald',
                            },
                        ],
                    },
                    {
                        tokens: [
                            {
                                id: 'norm-child',
                                code: 'Tabella figlia: dipendenti (id, nome, dipartimento_id)',
                                role: 'Riferimento leggero (lato N)',
                                description:
                                    'Invece di copiare il nome del dipartimento su ogni dipendente, salviamo solo il numero intero dipartimento_id che punta all’id del padre.',
                                color: 'sky',
                            },
                        ],
                    },
                    {
                        tokens: [
                            {
                                id: 'norm-link',
                                code: 'dipendenti.dipartimento_id ──▶ dipartimenti.id',
                                role: 'Collegamento 1:N',
                                description:
                                    'Un dipartimento (1) può ospitare molti dipendenti (N), mentre ogni dipendente appartiene a un solo dipartimento.',
                                color: 'purple',
                            },
                        ],
                    },
                ],
                frames: [
                    {
                        badge: 'Step 1 · Problema: replica verticale',
                        caption:
                            'Senza normalizzazione, il nome del dipartimento viene ripetuto in ogni riga. Basta un errore di battitura ("Ingegnera") per sporcare filtri e conteggi.',
                        scene: {
                            kind: 'table-flow',
                            tableName: 'dipendenti_non_normalizzati',
                            columns: [
                                { key: 'id', label: 'id' },
                                { key: 'nome', label: 'nome' },
                                { key: 'dipartimento', label: 'dipartimento', highlight: 'dimmed' },
                            ],
                            rows: [
                                { id: '1', status: 'normal', cells: { id: '1', nome: 'Damiano', dipartimento: 'Ingegneria' } },
                                { id: '2', status: 'updated', cells: { id: '2', nome: 'Claudia', dipartimento: 'Ingegnera (!)' } },
                                { id: '3', status: 'normal', cells: { id: '3', nome: 'Marco', dipartimento: 'Design' } },
                                { id: '4', status: 'normal', cells: { id: '4', nome: 'Gabriella', dipartimento: 'Marketing' } },
                            ],
                            note: 'Nota: ripetere la stessa stringa su tante righe si chiama replica verticale ed è la causa principale di dati incoerenti.',
                        },
                    },
                    {
                        badge: 'Step 2 · Normalizzazione: relazione 1:N con arco PK ↔ FK',
                        caption:
                            'Separando dipartimenti (tabella padre, lato 1) da dipendenti (tabella figlia, lato N), Damiano e Claudia puntano entrambi all’id = 1 tramite la colonna dipartimento_id (FK): zero stringhe duplicate.',
                        commandSql:
                            'dipartimenti(id PK)  ◀── 1:N ──  dipendenti(dipartimento_id FK)',
                        scene: {
                            kind: 'relation-graph',
                            layout: 'parent-children',
                            tables: [
                                {
                                    id: 'dipartimenti',
                                    tableName: 'dipartimenti',
                                    role: 'Padre (1)',
                                    position: 'left',
                                    columns: [
                                        { key: 'id', label: 'id', badge: 'PK' },
                                        { key: 'nome', label: 'nome' },
                                    ],
                                    rows: [
                                        { id: '1', status: 'highlight', cells: { id: '1', nome: 'Ingegneria' } },
                                        { id: '2', status: 'normal', cells: { id: '2', nome: 'Design' } },
                                        { id: '3', status: 'normal', cells: { id: '3', nome: 'Marketing' } },
                                    ],
                                },
                                {
                                    id: 'dipendenti',
                                    tableName: 'dipendenti',
                                    role: 'Figlia (N)',
                                    position: 'right',
                                    columns: [
                                        { key: 'id', label: 'id', badge: 'PK' },
                                        { key: 'nome', label: 'nome' },
                                        { key: 'dipartimento_id', label: 'dipartimento_id', badge: 'FK' },
                                    ],
                                    rows: [
                                        { id: '1', status: 'highlight', cells: { id: '1', nome: 'Damiano', dipartimento_id: '1' } },
                                        { id: '2', status: 'highlight', cells: { id: '2', nome: 'Claudia', dipartimento_id: '1' } },
                                        { id: '3', status: 'normal', cells: { id: '3', nome: 'Marco', dipartimento_id: '2' } },
                                        { id: '4', status: 'normal', cells: { id: '4', nome: 'Gabriella', dipartimento_id: '3' } },
                                    ],
                                },
                            ],
                            edges: [
                                {
                                    id: 'e-norm-1n',
                                    fromTableId: 'dipendenti',
                                    fromColKey: 'dipartimento_id',
                                    toTableId: 'dipartimenti',
                                    toColKey: 'id',
                                    cardinality: '1:N',
                                    actionLabel: 'REFERENCES',
                                    state: 'active',
                                },
                            ],
                            note: 'Un dipartimento (1) può ospitare molti dipendenti (N). Se rinomini "Ingegneria" nella tabella padre, tutti i figli vedono subito il nuovo nome.',
                        },
                    },
                ],
            },
            {
                id: 'fk-references-topdown',
                label: 'FOREIGN KEY & Top-Down',
                title: '2. Chiave Esterna (FOREIGN KEY / REFERENCES) e ordine Top-Down',
                explanation:
                    'Una Chiave Esterna (FOREIGN KEY, abbreviata FK) si definisce con la parola chiave REFERENCES e impone l’Integrità Referenziale: PostgreSQL verifica automaticamente che ogni valore inserito nella colonna figlia esista davvero nella tabella padre. Per questo i dati vanno inseriti in ordine Top-Down (prima il padre, poi il figlio): se provi a collegare un id inesistente, PostgreSQL blocca il comando con il codice di errore SQLSTATE 23503 (violazione di Chiave Esterna).',
                anatomyTitle: 'Anatomia di una colonna con vincolo REFERENCES',
                anatomyLines: [
                    {
                        tokens: [
                            {
                                id: 'fk-create',
                                code: 'CREATE TABLE progetti (',
                                role: 'Tabella figlia',
                                description: 'Definisce la tabella che dipende da dipartimenti.',
                                color: 'slate',
                            },
                        ],
                    },
                    {
                        indent: 1,
                        tokens: [
                            {
                                id: 'fk-pk',
                                code: 'id SERIAL PRIMARY KEY,',
                                role: 'Chiave Primaria (PK)',
                                description: 'Identifica in modo univoco ogni singolo progetto.',
                                color: 'amber',
                            },
                        ],
                    },
                    {
                        indent: 1,
                        tokens: [
                            {
                                id: 'fk-title',
                                code: 'titolo VARCHAR(80) NOT NULL,',
                                role: 'Colonna dati',
                                description: 'Nome obbligatorio del progetto.',
                                color: 'slate',
                            },
                        ],
                    },
                    {
                        indent: 1,
                        tokens: [
                            {
                                id: 'fk-col',
                                code: 'dipartimento_id INT NOT NULL',
                                role: 'Colonna Chiave Esterna (FK)',
                                description:
                                    'Deve avere un tipo compatibile con la colonna puntata nella tabella padre (INT compatibile con SERIAL).',
                                color: 'sky',
                            },
                            {
                                id: 'fk-ref',
                                code: 'REFERENCES dipartimenti(id)',
                                role: 'Vincolo di Integrità Referenziale',
                                description:
                                    'Obbliga PostgreSQL a controllare che ogni valore di dipartimento_id esista realmente nella colonna id di dipartimenti.',
                                color: 'purple',
                            },
                        ],
                    },
                    {
                        tokens: [
                            {
                                id: 'fk-end',
                                code: ');',
                                role: 'Chiusura comando',
                                description: 'Crea la tabella e registra la FK nel catalogo pg_constraint.',
                                color: 'slate',
                            },
                        ],
                    },
                ],
                frames: [
                    {
                        badge: 'Step 1 · Ordine Top-Down: prima il padre',
                        caption:
                            'Si crea e popola sempre prima la tabella padre (dipartimenti): solo così esistono gli id validi (1, 2, 3) a cui i figli possono agganciarsi.',
                        commandSql: "INSERT INTO dipartimenti (nome) VALUES ('Ingegneria'), ('Design'), ('Marketing');",
                        scene: {
                            kind: 'table-flow',
                            tableName: 'dipartimenti (Tabella Padre)',
                            columns: [
                                { key: 'id', label: 'id (PK)', highlight: 'selected' },
                                { key: 'nome', label: 'nome' },
                            ],
                            rows: [
                                { id: '1', status: 'inserted', cells: { id: '1', nome: 'Ingegneria' } },
                                { id: '2', status: 'inserted', cells: { id: '2', nome: 'Design' } },
                                { id: '3', status: 'inserted', cells: { id: '3', nome: 'Marketing' } },
                            ],
                        },
                    },
                    {
                        badge: 'Step 2 · Inserimento figlio valido (Top-Down)',
                        caption:
                            'Inserendo "Motore SQL" con dipartimento_id = 1, PostgreSQL risale l’arco FK verso dipartimenti.id, trova la riga 1 ("Ingegneria") e approva l’inserimento.',
                        commandSql: "INSERT INTO progetti (titolo, dipartimento_id) VALUES ('Motore SQL', 1);",
                        scene: {
                            kind: 'relation-graph',
                            layout: 'parent-children',
                            tables: [
                                {
                                    id: 'dipartimenti',
                                    tableName: 'dipartimenti',
                                    role: 'Padre (1)',
                                    position: 'left',
                                    columns: [
                                        { key: 'id', label: 'id', badge: 'PK' },
                                        { key: 'nome', label: 'nome' },
                                    ],
                                    rows: [
                                        { id: '1', status: 'highlight', cells: { id: '1', nome: 'Ingegneria' } },
                                        { id: '2', status: 'normal', cells: { id: '2', nome: 'Design' } },
                                        { id: '3', status: 'normal', cells: { id: '3', nome: 'Marketing' } },
                                    ],
                                },
                                {
                                    id: 'progetti',
                                    tableName: 'progetti',
                                    role: 'Figlia (N)',
                                    position: 'right',
                                    columns: [
                                        { key: 'id', label: 'id', badge: 'PK' },
                                        { key: 'titolo', label: 'titolo' },
                                        { key: 'dipartimento_id', label: 'dipartimento_id', badge: 'FK' },
                                    ],
                                    rows: [
                                        { id: '1', status: 'highlight', cells: { id: '1', titolo: 'Motore SQL', dipartimento_id: '1' } },
                                    ],
                                },
                            ],
                            edges: [
                                {
                                    id: 'e-topdown-ok',
                                    fromTableId: 'progetti',
                                    fromColKey: 'dipartimento_id',
                                    toTableId: 'dipartimenti',
                                    toColKey: 'id',
                                    cardinality: '1:N',
                                    actionLabel: 'ID 1 ✓',
                                    state: 'active',
                                },
                            ],
                            note: 'Ordine Top-Down rispettato: l’id 1 esiste già nella tabella padre, quindi il collegamento è valido.',
                        },
                    },
                    {
                        badge: 'Step 3 · Inserimento bloccato: id 99 inesistente (23503)',
                        caption:
                            'Se provi a inserire un progetto con dipartimento_id = 99, il collegamento fallisce perché 99 non esiste in dipartimenti: PostgreSQL rifiuta la riga con SQLSTATE 23503.',
                        commandSql: "INSERT INTO progetti (titolo, dipartimento_id) VALUES ('Progetto Orfano', 99);",
                        scene: {
                            kind: 'relation-graph',
                            layout: 'parent-children',
                            tables: [
                                {
                                    id: 'dipartimenti',
                                    tableName: 'dipartimenti',
                                    role: 'Padre (1)',
                                    position: 'left',
                                    columns: [
                                        { key: 'id', label: 'id', badge: 'PK' },
                                        { key: 'nome', label: 'nome' },
                                    ],
                                    rows: [
                                        { id: '1', status: 'normal', cells: { id: '1', nome: 'Ingegneria' } },
                                        { id: '2', status: 'normal', cells: { id: '2', nome: 'Design' } },
                                        { id: '3', status: 'normal', cells: { id: '3', nome: 'Marketing' } },
                                    ],
                                },
                                {
                                    id: 'progetti',
                                    tableName: 'progetti',
                                    role: 'Figlia (N)',
                                    position: 'right',
                                    columns: [
                                        { key: 'id', label: 'id', badge: 'PK' },
                                        { key: 'titolo', label: 'titolo' },
                                        { key: 'dipartimento_id', label: 'dipartimento_id', badge: 'FK' },
                                    ],
                                    rows: [
                                        { id: '1', status: 'normal', cells: { id: '1', titolo: 'Motore SQL', dipartimento_id: '1' } },
                                        { id: '2', status: 'blocked', cells: { id: '✕', titolo: 'Progetto Orfano', dipartimento_id: '99 (?)' } },
                                    ],
                                },
                            ],
                            edges: [
                                {
                                    id: 'e-topdown-block',
                                    fromTableId: 'progetti',
                                    fromColKey: 'dipartimento_id',
                                    toTableId: 'dipartimenti',
                                    toColKey: 'id',
                                    cardinality: '1:N',
                                    actionLabel: '✕ 23503',
                                    state: 'blocked',
                                    dashed: true,
                                },
                            ],
                            note: 'SQLSTATE 23503: Key (dipartimento_id)=(99) is not present in table "dipartimenti". Nessuna riga orfana può entrare.',
                        },
                    },
                ],
            },
            {
                id: 'on-delete-actions',
                label: 'Azioni ON DELETE',
                title: '3. Azioni ON DELETE: RESTRICT, CASCADE, SET NULL e SET DEFAULT',
                explanation:
                    'Cosa succede se provi a eliminare una riga padre (es. un dipartimento) che ha ancora righe collegate nelle tabelle figlie? La clausola ON DELETE istruisce PostgreSQL sul comportamento automatico da applicare: bloccare la cancellazione (RESTRICT), propagarla ai figli (CASCADE), svuotare il collegamento (SET NULL) oppure assegnare un reparto di ripiego (SET DEFAULT).',
                anatomyTitle: 'Le quattro strategie ON DELETE su una Chiave Esterna',
                anatomyLines: [
                    {
                        tokens: [
                            {
                                id: 'od-restrict',
                                code: 'REFERENCES dipartimenti(id) ON DELETE RESTRICT',
                                role: 'Blocca se esistono figli (SQLSTATE 23001 / 23503)',
                                description:
                                    'Impedisce l’eliminazione del padre finché almeno una riga figlia vi fa riferimento (SQLSTATE 23001 per RESTRICT, 23503 per NO ACTION). Ideale per dati contabili o di budget da non perdere mai per errore.',
                                color: 'amber',
                            },
                        ],
                    },
                    {
                        tokens: [
                            {
                                id: 'od-cascade',
                                code: 'REFERENCES dipartimenti(id) ON DELETE CASCADE',
                                role: 'Elimina automaticamente i figli',
                                description:
                                    'Quando elimini il padre, PostgreSQL elimina a cascata tutte le righe figlie collegate. Utile per entità che non hanno senso senza il padre (es. progetti legati al reparto).',
                                color: 'rose',
                            },
                        ],
                    },
                    {
                        tokens: [
                            {
                                id: 'od-setnull',
                                code: 'dipartimento_id INT REFERENCES dipartimenti(id) ON DELETE SET NULL',
                                role: 'Scollega i figli impostando NULL',
                                description:
                                    'Le righe figlie restano salvate, ma la loro colonna FK diventa NULL (non assegnato). Nota: la colonna figlia NON deve avere il vincolo NOT NULL.',
                                color: 'sky',
                            },
                        ],
                    },
                    {
                        tokens: [
                            {
                                id: 'od-setdefault',
                                code: 'dipartimento_id INT DEFAULT 1 REFERENCES dipartimenti(id) ON DELETE SET DEFAULT',
                                role: 'Riassegna il valore DEFAULT',
                                description:
                                    'Alla cancellazione del padre, la colonna figlia prende il proprio valore DEFAULT (che deve corrispondere a un id esistente nella tabella padre).',
                                color: 'emerald',
                            },
                        ],
                    },
                ],
                frames: [
                    {
                        badge: 'Step 1 · ON DELETE RESTRICT blocca Ingegneria (id = 1)',
                        caption:
                            'Tutte e 3 le tabelle figlie puntano a dipartimenti. Provando a eliminare Ingegneria (id = 1), l’arco RESTRICT verso budget blocca l’intera operazione (SQLSTATE 23001) e nessuna riga viene toccata.',
                        commandSql: 'DELETE FROM dipartimenti WHERE id = 1;',
                        scene: {
                            kind: 'relation-graph',
                            layout: 'parent-children',
                            tables: [
                                {
                                    id: 'dipartimenti',
                                    tableName: 'dipartimenti',
                                    role: 'Padre (1)',
                                    position: 'left',
                                    columns: [
                                        { key: 'id', label: 'id', badge: 'PK' },
                                        { key: 'nome', label: 'nome' },
                                    ],
                                    rows: [
                                        { id: '1', status: 'blocked', cells: { id: '1', nome: 'Ingegneria' } },
                                        { id: '2', status: 'normal', cells: { id: '2', nome: 'Design' } },
                                    ],
                                },
                                {
                                    id: 'budget',
                                    tableName: 'budget',
                                    role: 'Figlia · RESTRICT',
                                    position: 'right',
                                    columns: [
                                        { key: 'importo', label: 'importo' },
                                        { key: 'dipartimento_id', label: 'dipartimento_id', badge: 'FK' },
                                    ],
                                    rows: [
                                        { id: '1', status: 'blocked', cells: { importo: '50000.00', dipartimento_id: '1' } },
                                    ],
                                },
                                {
                                    id: 'progetti',
                                    tableName: 'progetti',
                                    role: 'Figlia · CASCADE',
                                    position: 'right',
                                    columns: [
                                        { key: 'titolo', label: 'titolo' },
                                        { key: 'dipartimento_id', label: 'dipartimento_id', badge: 'FK' },
                                    ],
                                    rows: [
                                        { id: '1', status: 'normal', cells: { titolo: 'Motore SQL', dipartimento_id: '1' } },
                                        { id: '2', status: 'normal', cells: { titolo: 'Nuovo Logo', dipartimento_id: '2' } },
                                    ],
                                },
                                {
                                    id: 'dipendenti',
                                    tableName: 'dipendenti',
                                    role: 'Figlia · SET NULL',
                                    position: 'right',
                                    columns: [
                                        { key: 'nome', label: 'nome' },
                                        { key: 'dipartimento_id', label: 'dipartimento_id', badge: 'FK' },
                                    ],
                                    rows: [
                                        { id: '1', status: 'normal', cells: { nome: 'Damiano', dipartimento_id: '1' } },
                                        { id: '2', status: 'normal', cells: { nome: 'Marco', dipartimento_id: '2' } },
                                    ],
                                },
                            ],
                            edges: [
                                {
                                    id: 'e-del1-budget',
                                    fromTableId: 'budget',
                                    fromColKey: 'dipartimento_id',
                                    toTableId: 'dipartimenti',
                                    toColKey: 'id',
                                    cardinality: '1:N',
                                    actionLabel: '✕ RESTRICT',
                                    state: 'blocked',
                                    dashed: true,
                                },
                                {
                                    id: 'e-del1-progetti',
                                    fromTableId: 'progetti',
                                    fromColKey: 'dipartimento_id',
                                    toTableId: 'dipartimenti',
                                    toColKey: 'id',
                                    cardinality: '1:N',
                                    actionLabel: 'CASCADE',
                                    state: 'normal',
                                },
                                {
                                    id: 'e-del1-dipendenti',
                                    fromTableId: 'dipendenti',
                                    fromColKey: 'dipartimento_id',
                                    toTableId: 'dipartimenti',
                                    toColKey: 'id',
                                    cardinality: '1:N',
                                    actionLabel: 'SET NULL',
                                    state: 'normal',
                                },
                            ],
                            note: 'Basta una sola relazione RESTRICT con righe collegate per proteggere il padre: la DELETE fallisce in blocco (SQLSTATE 23001).',
                        },
                    },
                    {
                        badge: 'Step 2 · CASCADE + SET NULL simultanei su Design (id = 2)',
                        caption:
                            'Design (id = 2) non ha righe in budget: la DELETE riesce e propaga due effetti diversi nello stesso istante — "Nuovo Logo" sparisce da progetti (CASCADE) mentre Marco resta in dipendenti con dipartimento_id = NULL (SET NULL).',
                        commandSql: 'DELETE FROM dipartimenti WHERE id = 2;',
                        scene: {
                            kind: 'relation-graph',
                            layout: 'parent-children',
                            tables: [
                                {
                                    id: 'dipartimenti',
                                    tableName: 'dipartimenti',
                                    role: 'Padre (1)',
                                    position: 'left',
                                    columns: [
                                        { key: 'id', label: 'id', badge: 'PK' },
                                        { key: 'nome', label: 'nome' },
                                    ],
                                    rows: [
                                        { id: '1', status: 'normal', cells: { id: '1', nome: 'Ingegneria' } },
                                        { id: '2', status: 'deleted', cells: { id: '2', nome: 'Design' } },
                                    ],
                                },
                                {
                                    id: 'budget',
                                    tableName: 'budget',
                                    role: 'Figlia · RESTRICT',
                                    position: 'right',
                                    columns: [
                                        { key: 'importo', label: 'importo' },
                                        { key: 'dipartimento_id', label: 'dipartimento_id', badge: 'FK' },
                                    ],
                                    rows: [
                                        { id: '1', status: 'normal', cells: { importo: '50000.00', dipartimento_id: '1' } },
                                    ],
                                },
                                {
                                    id: 'progetti',
                                    tableName: 'progetti',
                                    role: 'Figlia · CASCADE',
                                    position: 'right',
                                    columns: [
                                        { key: 'titolo', label: 'titolo' },
                                        { key: 'dipartimento_id', label: 'dipartimento_id', badge: 'FK' },
                                    ],
                                    rows: [
                                        { id: '1', status: 'normal', cells: { titolo: 'Motore SQL', dipartimento_id: '1' } },
                                        { id: '2', status: 'deleted', cells: { titolo: 'Nuovo Logo', dipartimento_id: '2' } },
                                    ],
                                },
                                {
                                    id: 'dipendenti',
                                    tableName: 'dipendenti',
                                    role: 'Figlia · SET NULL',
                                    position: 'right',
                                    columns: [
                                        { key: 'nome', label: 'nome' },
                                        { key: 'dipartimento_id', label: 'dipartimento_id', badge: 'FK' },
                                    ],
                                    rows: [
                                        { id: '1', status: 'normal', cells: { nome: 'Damiano', dipartimento_id: '1' } },
                                        {
                                            id: '2',
                                            status: 'updated',
                                            cells: { nome: 'Marco', dipartimento_id: 'NULL' },
                                            changedCells: {
                                                dipartimento_id: { before: '2', after: 'NULL' },
                                            },
                                        },
                                    ],
                                },
                            ],
                            edges: [
                                {
                                    id: 'e-del2-budget',
                                    fromTableId: 'budget',
                                    fromColKey: 'dipartimento_id',
                                    toTableId: 'dipartimenti',
                                    toColKey: 'id',
                                    cardinality: '1:N',
                                    actionLabel: 'RESTRICT',
                                    state: 'normal',
                                },
                                {
                                    id: 'e-del2-progetti',
                                    fromTableId: 'progetti',
                                    fromColKey: 'dipartimento_id',
                                    toTableId: 'dipartimenti',
                                    toColKey: 'id',
                                    cardinality: '1:N',
                                    actionLabel: 'CASCADE',
                                    state: 'cascade',
                                },
                                {
                                    id: 'e-del2-dipendenti',
                                    fromTableId: 'dipendenti',
                                    fromColKey: 'dipartimento_id',
                                    toTableId: 'dipartimenti',
                                    toColKey: 'id',
                                    cardinality: '1:N',
                                    actionLabel: 'SET NULL',
                                    state: 'set-null',
                                },
                            ],
                            note: 'Un solo comando DELETE sul padre può attivare contemporaneamente CASCADE su una figlia e SET NULL su un’altra.',
                        },
                    },
                    {
                        badge: 'Step 3 · ON DELETE SET DEFAULT (riassegnazione)',
                        caption:
                            'Se invece la colonna FK ha DEFAULT 1 e ON DELETE SET DEFAULT, eliminando Design (id = 2) PostgreSQL sposta automaticamente Marco sul dipartimento predefinito (id = 1).',
                        commandSql:
                            'dipartimento_id INT DEFAULT 1 REFERENCES dipartimenti(id) ON DELETE SET DEFAULT',
                        scene: {
                            kind: 'relation-graph',
                            layout: 'parent-children',
                            tables: [
                                {
                                    id: 'dipartimenti',
                                    tableName: 'dipartimenti',
                                    role: 'Padre (1)',
                                    position: 'left',
                                    columns: [
                                        { key: 'id', label: 'id', badge: 'PK' },
                                        { key: 'nome', label: 'nome' },
                                    ],
                                    rows: [
                                        { id: '1', status: 'highlight', cells: { id: '1', nome: 'Ingegneria (DEFAULT)' } },
                                        { id: '2', status: 'deleted', cells: { id: '2', nome: 'Design' } },
                                    ],
                                },
                                {
                                    id: 'dipendenti',
                                    tableName: 'dipendenti',
                                    role: 'Figlia · SET DEFAULT',
                                    position: 'right',
                                    columns: [
                                        { key: 'nome', label: 'nome' },
                                        { key: 'dipartimento_id', label: 'dipartimento_id', badge: 'FK' },
                                    ],
                                    rows: [
                                        { id: '1', status: 'normal', cells: { nome: 'Damiano', dipartimento_id: '1' } },
                                        {
                                            id: '2',
                                            status: 'updated',
                                            cells: { nome: 'Marco', dipartimento_id: '1' },
                                            changedCells: {
                                                dipartimento_id: { before: '2', after: '1' },
                                            },
                                        },
                                    ],
                                },
                            ],
                            edges: [
                                {
                                    id: 'e-del3-default',
                                    fromTableId: 'dipendenti',
                                    fromColKey: 'dipartimento_id',
                                    toTableId: 'dipartimenti',
                                    toColKey: 'id',
                                    cardinality: '1:N',
                                    actionLabel: 'SET DEFAULT',
                                    state: 'set-default',
                                },
                            ],
                            note: 'Nota: il valore DEFAULT (qui 1) deve esistere nella tabella padre, altrimenti PostgreSQL blocca la DELETE.',
                        },
                    },
                ],
            },
            {
                id: 'many-to-many-junction',
                label: 'Molti-a-Molti (M:N)',
                title: '4. Relazioni Molti-a-Molti (M:N) e Tabella Ponte (Junction Table)',
                explanation:
                    'Quando un dipendente può lavorare a più progetti e lo stesso progetto può coinvolgere più dipendenti, abbiamo una relazione Molti-a-Molti (M:N). Non si aggiungono mai colonne fisse come progetto_1, progetto_2 (difficili da cercare e limitate a un numero fisso): si crea invece una Tabella Ponte — chiamata in inglese Junction Table — che contiene due Chiavi Esterne e una Chiave Primaria composta (o un vincolo UNIQUE composto) sulla coppia di id per evitare assegnazioni duplicate.',
                anatomyTitle: 'Anatomia della Tabella Ponte assegnazioni',
                anatomyLines: [
                    {
                        tokens: [
                            {
                                id: 'mn-create',
                                code: 'CREATE TABLE assegnazioni (',
                                role: 'Tabella Ponte (Junction Table)',
                                description:
                                    'Spezza la relazione M:N in due relazioni 1:N pulite verso dipendenti e progetti.',
                                color: 'emerald',
                            },
                        ],
                    },
                    {
                        indent: 1,
                        tokens: [
                            {
                                id: 'mn-fk1',
                                code: 'dipendente_id INT NOT NULL REFERENCES dipendenti(id) ON DELETE CASCADE,',
                                role: 'Prima Chiave Esterna (FK)',
                                description:
                                    'Collega la riga a un dipendente esistente; se il dipendente viene eliminato, spariscono solo le sue righe di assegnazione.',
                                color: 'sky',
                            },
                        ],
                    },
                    {
                        indent: 1,
                        tokens: [
                            {
                                id: 'mn-fk2',
                                code: 'progetto_id INT NOT NULL REFERENCES progetti(id) ON DELETE CASCADE,',
                                role: 'Seconda Chiave Esterna (FK)',
                                description:
                                    'Collega la riga a un progetto esistente; se il progetto viene eliminato, vengono pulite le relative assegnazioni.',
                                color: 'purple',
                            },
                        ],
                    },
                    {
                        indent: 1,
                        tokens: [
                            {
                                id: 'mn-pk',
                                code: 'PRIMARY KEY (dipendente_id, progetto_id)',
                                role: 'Chiave Primaria composta (o UNIQUE composto)',
                                description:
                                    'Impedisce di assegnare due volte lo stesso dipendente allo stesso progetto, mentre permette allo stesso dipendente di lavorare su progetti diversi.',
                                color: 'amber',
                            },
                        ],
                    },
                    {
                        tokens: [
                            {
                                id: 'mn-end',
                                code: ');',
                                role: 'Chiusura comando',
                                description: 'La tabella ponte è pronta per registrare qualsiasi numero di collegamenti M:N.',
                                color: 'slate',
                            },
                        ],
                    },
                ],
                frames: [
                    {
                        badge: 'Step 1 · Anti-pattern: colonne progetto_1, progetto_2',
                        caption:
                            'Aggiungere colonne numerate ti costringe a lasciare molti NULL e ti blocca appena un dipendente supera il numero massimo previsto.',
                        scene: {
                            kind: 'table-flow',
                            tableName: 'dipendenti (schema rigido da evitare)',
                            columns: [
                                { key: 'nome', label: 'nome' },
                                { key: 'progetto_1', label: 'progetto_1', highlight: 'dimmed' },
                                { key: 'progetto_2', label: 'progetto_2', highlight: 'dimmed' },
                                { key: 'progetto_3', label: 'progetto_3?', highlight: 'dimmed' },
                            ],
                            rows: [
                                { id: '1', status: 'normal', cells: { nome: 'Damiano', progetto_1: 'Motore SQL', progetto_2: 'App Mobile', progetto_3: 'NULL' } },
                                { id: '2', status: 'normal', cells: { nome: 'Claudia', progetto_1: 'Motore SQL', progetto_2: 'NULL', progetto_3: 'NULL' } },
                            ],
                            note: 'Nota: cercare chi lavora su "App Mobile" richiederebbe controllare progetto_1 OR progetto_2 OR progetto_3…',
                        },
                    },
                    {
                        badge: 'Step 2 · Grafo M:N con Tabella Ponte assegnazioni',
                        caption:
                            'La Junction Table assegnazioni sta al centro con due archi 1:N simmetrici: Damiano (1) lavora su due progetti (1 e 2), mentre "Motore SQL" (1) coinvolge sia Damiano (1) sia Claudia (2).',
                        commandSql:
                            'INSERT INTO assegnazioni (dipendente_id, progetto_id) VALUES (1, 1), (1, 2), (2, 1);',
                        scene: {
                            kind: 'relation-graph',
                            layout: 'junction',
                            tables: [
                                {
                                    id: 'dipendenti',
                                    tableName: 'dipendenti',
                                    role: 'Entità A (1)',
                                    position: 'left',
                                    columns: [
                                        { key: 'id', label: 'id', badge: 'PK' },
                                        { key: 'nome', label: 'nome' },
                                    ],
                                    rows: [
                                        { id: '1', status: 'highlight', cells: { id: '1', nome: 'Damiano' } },
                                        { id: '2', status: 'highlight', cells: { id: '2', nome: 'Claudia' } },
                                    ],
                                },
                                {
                                    id: 'assegnazioni',
                                    tableName: 'assegnazioni',
                                    role: 'Tabella Ponte · M:N',
                                    position: 'center',
                                    columns: [
                                        { key: 'dipendente_id', label: 'dipendente_id', badge: 'PK+FK' },
                                        { key: 'progetto_id', label: 'progetto_id', badge: 'PK+FK' },
                                    ],
                                    rows: [
                                        { id: '1-1', status: 'highlight', cells: { dipendente_id: '1', progetto_id: '1' } },
                                        { id: '1-2', status: 'highlight', cells: { dipendente_id: '1', progetto_id: '2' } },
                                        { id: '2-1', status: 'highlight', cells: { dipendente_id: '2', progetto_id: '1' } },
                                    ],
                                },
                                {
                                    id: 'progetti',
                                    tableName: 'progetti',
                                    role: 'Entità B (1)',
                                    position: 'right',
                                    columns: [
                                        { key: 'id', label: 'id', badge: 'PK' },
                                        { key: 'titolo', label: 'titolo' },
                                    ],
                                    rows: [
                                        { id: '1', status: 'highlight', cells: { id: '1', titolo: 'Motore SQL' } },
                                        { id: '2', status: 'highlight', cells: { id: '2', titolo: 'App Mobile' } },
                                    ],
                                },
                            ],
                            edges: [
                                {
                                    id: 'e-mn-left',
                                    fromTableId: 'assegnazioni',
                                    fromColKey: 'dipendente_id',
                                    toTableId: 'dipendenti',
                                    toColKey: 'id',
                                    cardinality: 'N:1',
                                    actionLabel: 'CASCADE',
                                    state: 'active',
                                },
                                {
                                    id: 'e-mn-right',
                                    fromTableId: 'assegnazioni',
                                    fromColKey: 'progetto_id',
                                    toTableId: 'progetti',
                                    toColKey: 'id',
                                    cardinality: 'N:1',
                                    actionLabel: 'CASCADE',
                                    state: 'active',
                                },
                            ],
                            note: 'La Chiave Primaria composta (dipendente_id, progetto_id) blocca i duplicati (es. un secondo (1, 1) con SQLSTATE 23505), mentre permette qualsiasi combinazione distinta.',
                        },
                    },
                ],
            },
        ],
        summaryItems: [
            {
                command: 'REFERENCES padre(id)',
                effect: 'Crea una Chiave Esterna (FK) che garantisce l’Integrità Referenziale (blocca id inesistenti con SQLSTATE 23503).',
            },
            {
                command: 'ON DELETE RESTRICT / NO ACTION',
                effect: 'Impedisce di eliminare una riga padre se esistono ancora righe figlie collegate.',
            },
            {
                command: 'ON DELETE CASCADE / SET NULL / SET DEFAULT',
                effect: 'Elimina i figli a cascata, imposta la FK a NULL (se nullable) oppure assegna il valore DEFAULT.',
            },
            {
                command: 'Tabella Ponte + PRIMARY KEY (a_id, b_id)',
                effect: 'Modella relazioni Molti-a-Molti (M:N) con due FK e impedisce coppie duplicate.',
            },
        ],
        goldenRule:
            'Inserisci sempre prima le righe padre e poi le righe figlie (ordine Top-Down), e scegli la clausola ON DELETE pensando all’importanza dei dati figli: RESTRICT per proteggerli, CASCADE per pulirli insieme al padre, SET NULL per conservarli scollegati.',
    },

    // =========================================================================
    // FASE 3.2 — UNIRE DATI DA PIÙ TABELLE (CROSS, INNER, LEFT, RIGHT JOIN)
    // =========================================================================
    'joins-and-fk': {
        conceptId: 'joins-and-fk',
        phaseLabel: 'Fase 3 · Relazioni',
        title: 'Unire Dati da più Tabelle (CROSS, INNER, LEFT, RIGHT JOIN)',
        subtitle:
            'Ricostruire informazioni divise su più tabelle partendo dal Prodotto Cartesiano, abbinando le righe tramite Chiave Esterna (FK) e Chiave Primaria (PK) e gestendo i valori mancanti (NULL).',
        concepts: [
            {
                id: 'cross-join',
                label: 'CROSS JOIN',
                title: '1. CROSS JOIN (Prodotto Cartesiano) — La base mentale di tutte le JOIN',
                explanation:
                    'Quando separi i dati in più tabelle (come dipendenti e dipartimenti), hai bisogno di un comando per ricomporli al momento della lettura: la clausola JOIN. Il punto di partenza concettuale di ogni JOIN è il CROSS JOIN, chiamato anche Prodotto Cartesiano: combina ogni riga della prima tabella con ogni riga della seconda, generando N × M coppie. Senza una condizione ON, PostgreSQL moltiplica i dati tra loro, producendo anche accoppiamenti che non corrispondono alla realtà.',
                anatomyTitle: 'Anatomia di un CROSS JOIN',
                anatomyLines: [
                    {
                        tokens: [
                            {
                                id: 'cj-sel',
                                code: 'SELECT d.nome AS dipendente, dep.nome AS dipartimento',
                                role: 'Colonne da mostrare con alias AS',
                                description:
                                    'Sia dipendenti che dipartimenti hanno una colonna chiamata nome: con AS assegniamo etichette chiare nel risultato finale.',
                                color: 'emerald',
                            },
                        ],
                    },
                    {
                        tokens: [
                            {
                                id: 'cj-from',
                                code: 'FROM dipendenti d',
                                role: 'Tabella sinistra + alias breve (d)',
                                description:
                                    'La prima tabella della query. La lettera "d" è un alias di tabella: una scorciatoia per non riscrivere "dipendenti" ogni volta.',
                                color: 'sky',
                            },
                        ],
                    },
                    {
                        tokens: [
                            {
                                id: 'cj-join',
                                code: 'CROSS JOIN',
                                role: 'Prodotto Cartesiano (N × M)',
                                description:
                                    'Abbina ogni riga di dipendenti con tutte le righe di dipartimenti. Non accetta la clausola ON.',
                                color: 'purple',
                            },
                            {
                                id: 'cj-right',
                                code: 'dipartimenti dep',
                                role: 'Tabella destra + alias (dep)',
                                description:
                                    'La seconda tabella. Con 2 dipendenti e 3 dipartimenti, il risultato contiene esattamente 2 × 3 = 6 righe.',
                                color: 'amber',
                            },
                        ],
                        suffix: ';',
                    },
                ],
                frames: [
                    {
                        badge: 'Step 1 · Una riga sinistra × tutte le righe destre',
                        caption:
                            'Senza condizione ON, la prima riga (Damiano) viene combinata con tutti e 3 i dipartimenti: Ingegneria, Design e Ricerca.',
                        commandSql:
                            'SELECT d.nome AS dipendente, dep.nome AS dipartimento FROM dipendenti d CROSS JOIN dipartimenti dep;',
                        scene: {
                            kind: 'join-match',
                            joinLabel: 'CROSS JOIN · 2 × 3 = 6 coppie',
                            onLabel: 'Nessuna condizione ON (Prodotto Cartesiano)',
                            leftTable: {
                                tableName: 'dipendenti',
                                alias: 'd',
                                role: 'Sinistra (2)',
                                columns: [
                                    { key: 'nome', label: 'nome' },
                                    { key: 'dipartimento_id', label: 'dipartimento_id', badge: 'FK' },
                                ],
                                rows: [
                                    { id: 'l1', status: 'cross', cells: { nome: 'Damiano', dipartimento_id: '1' } },
                                    { id: 'l2', status: 'normal', cells: { nome: 'Marco', dipartimento_id: '2' } },
                                ],
                            },
                            rightTable: {
                                tableName: 'dipartimenti',
                                alias: 'dep',
                                role: 'Destra (3)',
                                columns: [
                                    { key: 'id', label: 'id', badge: 'PK' },
                                    { key: 'nome', label: 'nome' },
                                ],
                                rows: [
                                    { id: 'r1', status: 'cross', cells: { id: '1', nome: 'Ingegneria' } },
                                    { id: 'r2', status: 'cross', cells: { id: '2', nome: 'Design' } },
                                    { id: 'r3', status: 'cross', cells: { id: '3', nome: 'Ricerca' } },
                                ],
                            },
                            edges: [
                                { id: 'cj-1', leftRowId: 'l1', rightRowId: 'r1', state: 'cross' },
                                { id: 'cj-2', leftRowId: 'l1', rightRowId: 'r2', state: 'cross' },
                                { id: 'cj-3', leftRowId: 'l1', rightRowId: 'r3', state: 'cross' },
                            ],
                            note: 'Nota: anche se Damiano ha dipartimento_id = 1, CROSS JOIN lo abbina comunque a Design (2) e Ricerca (3).',
                        },
                    },
                    {
                        badge: 'Step 2 · Risultato completo N × M (moltiplicazione delle righe)',
                        caption:
                            'Ripetendo l’operazione anche per Marco si ottengono 2 × 3 = 6 righe. Su tabelle grandi (es. 1.000 × 1.000 righe) un CROSS JOIN involontario genera 1.000.000 di righe!',
                        commandSql:
                            'SELECT d.nome AS dipendente, dep.nome AS dipartimento FROM dipendenti d CROSS JOIN dipartimenti dep;',
                        scene: {
                            kind: 'join-match',
                            joinLabel: 'CROSS JOIN · 6 righe generate',
                            onLabel: 'Tutte le combinazioni possibili',
                            leftTable: {
                                tableName: 'dipendenti',
                                alias: 'd',
                                role: 'Sinistra (2)',
                                columns: [
                                    { key: 'nome', label: 'nome' },
                                    { key: 'dipartimento_id', label: 'dipartimento_id', badge: 'FK' },
                                ],
                                rows: [
                                    { id: 'l1', status: 'normal', cells: { nome: 'Damiano', dipartimento_id: '1' } },
                                    { id: 'l2', status: 'cross', cells: { nome: 'Marco', dipartimento_id: '2' } },
                                ],
                            },
                            rightTable: {
                                tableName: 'dipartimenti',
                                alias: 'dep',
                                role: 'Destra (3)',
                                columns: [
                                    { key: 'id', label: 'id', badge: 'PK' },
                                    { key: 'nome', label: 'nome' },
                                ],
                                rows: [
                                    { id: 'r1', status: 'cross', cells: { id: '1', nome: 'Ingegneria' } },
                                    { id: 'r2', status: 'cross', cells: { id: '2', nome: 'Design' } },
                                    { id: 'r3', status: 'cross', cells: { id: '3', nome: 'Ricerca' } },
                                ],
                            },
                            edges: [
                                { id: 'cj-m1', leftRowId: 'l2', rightRowId: 'r1', state: 'cross' },
                                { id: 'cj-m2', leftRowId: 'l2', rightRowId: 'r2', state: 'cross' },
                                { id: 'cj-m3', leftRowId: 'l2', rightRowId: 'r3', state: 'cross' },
                            ],
                            outputTitle: 'Risultato CROSS JOIN (2 × 3 = 6 righe)',
                            outputColumns: ['dipendente', 'dipartimento'],
                            outputRows: [
                                { dipendente: 'Damiano', dipartimento: 'Ingegneria' },
                                { dipendente: 'Damiano', dipartimento: 'Design' },
                                { dipendente: 'Damiano', dipartimento: 'Ricerca' },
                                { dipendente: 'Marco', dipartimento: 'Ingegneria' },
                                { dipendente: 'Marco', dipartimento: 'Design' },
                                { dipendente: 'Marco', dipartimento: 'Ricerca' },
                            ],
                            note: 'Usa CROSS JOIN solo quando ti servono davvero tutte le combinazioni (es. taglie × colori di un catalogo).',
                        },
                    },
                ],
            },
            {
                id: 'inner-join',
                label: 'INNER JOIN',
                title: '2. INNER JOIN ... ON — Tenere solo le coppie abbinate (FK = PK)',
                explanation:
                    'La INNER JOIN parte logicamente dal Prodotto Cartesiano ma applica subito il filtro della clausola ON: sopravvivono soltanto le coppie in cui la Chiave Esterna (FK, qui d.dipartimento_id) è uguale alla Chiave Primaria (PK, qui dep.id). Le righe che non trovano alcuna corrispondenza — come Gabriella (che ha dipartimento_id = NULL, cioè nessun valore) o il dipartimento Ricerca (che non ha dipendenti) — vengono scartate dal risultato.',
                anatomyTitle: 'Anatomia di una INNER JOIN con clausola ON',
                anatomyLines: [
                    {
                        tokens: [
                            {
                                id: 'ij-sel',
                                code: 'SELECT d.nome AS dipendente, dep.nome AS dipartimento',
                                role: 'Proiezione con alias',
                                description:
                                    'Estrae i nomi da entrambe le tabelle dando a ciascuna colonna un titolo distinto.',
                                color: 'slate',
                            },
                        ],
                    },
                    {
                        tokens: [
                            {
                                id: 'ij-from',
                                code: 'FROM dipendenti d',
                                role: 'Tabella sinistra',
                                description: 'Tabella di partenza che contiene la Chiave Esterna dipartimento_id.',
                                color: 'sky',
                            },
                        ],
                    },
                    {
                        tokens: [
                            {
                                id: 'ij-join',
                                code: 'INNER JOIN dipartimenti dep',
                                role: 'Unione stretta (solo match)',
                                description:
                                    'Include una riga nel risultato solo se trova almeno una riga corrispondente nell’altra tabella. Scrivere JOIN da solo equivale a INNER JOIN.',
                                color: 'emerald',
                            },
                            {
                                id: 'ij-on',
                                code: 'ON d.dipartimento_id = dep.id',
                                role: 'Condizione di abbinamento (FK = PK)',
                                description:
                                    'Indica a PostgreSQL quali colonne confrontare per collegare ciascun dipendente al proprio dipartimento.',
                                color: 'amber',
                            },
                        ],
                        suffix: ';',
                    },
                ],
                frames: [
                    {
                        badge: 'Step 1 · Abbinamento FK = PK riga per riga',
                        caption:
                            'Damiano (1) e Claudia (1) si collegano a Ingegneria (1); Marco (2) si collega a Design (2). Gabriella (NULL) e Ricerca (id = 3) non trovano alcun arco e vengono escluse.',
                        commandSql:
                            'SELECT d.nome AS dipendente, dep.nome AS dipartimento FROM dipendenti d INNER JOIN dipartimenti dep ON d.dipartimento_id = dep.id;',
                        scene: {
                            kind: 'join-match',
                            joinLabel: 'INNER JOIN',
                            onLabel: 'ON d.dipartimento_id = dep.id',
                            leftTable: {
                                tableName: 'dipendenti',
                                alias: 'd',
                                role: 'Sinistra (4)',
                                columns: [
                                    { key: 'nome', label: 'nome' },
                                    { key: 'dipartimento_id', label: 'dipartimento_id', badge: 'FK', highlight: true },
                                ],
                                rows: [
                                    { id: 'd1', status: 'matched', cells: { nome: 'Damiano', dipartimento_id: '1' } },
                                    { id: 'd2', status: 'matched', cells: { nome: 'Claudia', dipartimento_id: '1' } },
                                    { id: 'd3', status: 'matched', cells: { nome: 'Marco', dipartimento_id: '2' } },
                                    { id: 'd4', status: 'excluded', cells: { nome: 'Gabriella', dipartimento_id: 'NULL' } },
                                ],
                            },
                            rightTable: {
                                tableName: 'dipartimenti',
                                alias: 'dep',
                                role: 'Destra (3)',
                                columns: [
                                    { key: 'id', label: 'id', badge: 'PK', highlight: true },
                                    { key: 'nome', label: 'nome' },
                                ],
                                rows: [
                                    { id: 'dep1', status: 'matched', cells: { id: '1', nome: 'Ingegneria' } },
                                    { id: 'dep2', status: 'matched', cells: { id: '2', nome: 'Design' } },
                                    { id: 'dep3', status: 'excluded', cells: { id: '3', nome: 'Ricerca' } },
                                ],
                            },
                            edges: [
                                { id: 'ij-e1', leftRowId: 'd1', rightRowId: 'dep1', state: 'matched' },
                                { id: 'ij-e2', leftRowId: 'd2', rightRowId: 'dep1', state: 'matched' },
                                { id: 'ij-e3', leftRowId: 'd3', rightRowId: 'dep2', state: 'matched' },
                            ],
                            outputTitle: 'Risultato INNER JOIN (3 righe abbinate)',
                            outputColumns: ['dipendente', 'dipartimento'],
                            outputRows: [
                                { dipendente: 'Damiano', dipartimento: 'Ingegneria' },
                                { dipendente: 'Claudia', dipartimento: 'Ingegneria' },
                                { dipendente: 'Marco', dipartimento: 'Design' },
                            ],
                            note: 'Nota: NULL non è mai uguale a nulla (nemmeno a un altro NULL), quindi Gabriella non può fare match in una INNER JOIN.',
                        },
                    },
                ],
            },
            {
                id: 'left-right-join',
                label: 'LEFT & RIGHT JOIN',
                title: '3. LEFT JOIN e RIGHT JOIN — Conservare le righe senza corrispondenza',
                explanation:
                    'Spesso vuoi mostrare TUTTE le righe di una tabella anche quando non esiste una corrispondenza nell’altra. La LEFT JOIN mantiene ogni riga della tabella sinistra (quella nel FROM): se a destra non c’è alcun match, PostgreSQL riempie le colonne destre con NULL. La RIGHT JOIN fa l’esatto speculare, preservando tutte le righe della tabella destra.',
                anatomyTitle: 'Anatomia di una LEFT JOIN (e filtro per record scollegati)',
                anatomyLines: [
                    {
                        tokens: [
                            {
                                id: 'lr-sel',
                                code: 'SELECT d.nome AS dipendente, dep.nome AS dipartimento',
                                role: 'Colonne in uscita',
                                description:
                                    'Quando manca la corrispondenza a destra, dep.nome vale automaticamente NULL.',
                                color: 'slate',
                            },
                        ],
                    },
                    {
                        tokens: [
                            {
                                id: 'lr-from',
                                code: 'FROM dipendenti d',
                                role: 'Tabella preservata (Sinistra)',
                                description: 'Con LEFT JOIN, tutte le 4 righe di dipendenti compaiono sempre nel risultato.',
                                color: 'sky',
                            },
                            {
                                id: 'lr-join',
                                code: 'LEFT JOIN dipartimenti dep',
                                role: 'Unione esterna sinistra',
                                description:
                                    'Mantiene tutte le righe sinistre e aggiunge i dati destri solo dove ON è vero. Sostituendo LEFT con RIGHT si preservano invece tutte le righe destre.',
                                color: 'emerald',
                            },
                            {
                                id: 'lr-on',
                                code: 'ON d.dipartimento_id = dep.id',
                                role: 'Condizione di abbinamento',
                                description: 'Cerca il dipartimento corrispondente per ciascun dipendente.',
                                color: 'amber',
                            },
                        ],
                        suffix: ';',
                    },
                    {
                        tokens: [
                            {
                                id: 'lr-where',
                                code: '-- Pattern extra: WHERE dep.id IS NULL',
                                role: 'Trovare solo i record scollegati',
                                description:
                                    'Aggiungendo WHERE dep.id IS NULL dopo una LEFT JOIN estrai esclusivamente le righe sinistre prive di corrispondenza (qui solo Gabriella).',
                                color: 'purple',
                            },
                        ],
                    },
                ],
                frames: [
                    {
                        badge: 'Step 1 · LEFT JOIN: tutti i dipendenti (anche Gabriella → NULL)',
                        caption:
                            'Tutte le 4 righe di dipendenti sopravvivono. Per Gabriella (dipartimento_id = NULL) non esiste alcun dipartimento abbinato: PostgreSQL inserisce NULL nella colonna dipartimento, mentre Ricerca resta fuori.',
                        commandSql:
                            'SELECT d.nome AS dipendente, dep.nome AS dipartimento FROM dipendenti d LEFT JOIN dipartimenti dep ON d.dipartimento_id = dep.id;',
                        scene: {
                            kind: 'join-match',
                            joinLabel: 'LEFT JOIN',
                            onLabel: 'ON d.dipartimento_id = dep.id',
                            leftTable: {
                                tableName: 'dipendenti',
                                alias: 'd',
                                role: 'Sinistra · Preservata',
                                columns: [
                                    { key: 'nome', label: 'nome' },
                                    { key: 'dipartimento_id', label: 'dipartimento_id', badge: 'FK', highlight: true },
                                ],
                                rows: [
                                    { id: 'l1', status: 'matched', cells: { nome: 'Damiano', dipartimento_id: '1' } },
                                    { id: 'l2', status: 'matched', cells: { nome: 'Claudia', dipartimento_id: '1' } },
                                    { id: 'l3', status: 'matched', cells: { nome: 'Marco', dipartimento_id: '2' } },
                                    { id: 'l4', status: 'preserved-null', cells: { nome: 'Gabriella', dipartimento_id: 'NULL' } },
                                ],
                            },
                            rightTable: {
                                tableName: 'dipartimenti',
                                alias: 'dep',
                                role: 'Destra (3)',
                                columns: [
                                    { key: 'id', label: 'id', badge: 'PK', highlight: true },
                                    { key: 'nome', label: 'nome' },
                                ],
                                rows: [
                                    { id: 'r1', status: 'matched', cells: { id: '1', nome: 'Ingegneria' } },
                                    { id: 'r2', status: 'matched', cells: { id: '2', nome: 'Design' } },
                                    { id: 'r3', status: 'excluded', cells: { id: '3', nome: 'Ricerca' } },
                                ],
                            },
                            edges: [
                                { id: 'lj-1', leftRowId: 'l1', rightRowId: 'r1', state: 'matched' },
                                { id: 'lj-2', leftRowId: 'l2', rightRowId: 'r1', state: 'matched' },
                                { id: 'lj-3', leftRowId: 'l3', rightRowId: 'r2', state: 'matched' },
                            ],
                            nullIndicators: [
                                { side: 'left', rowId: 'l4', label: '→ NULL' },
                            ],
                            outputTitle: 'Risultato LEFT JOIN (4 righe)',
                            outputColumns: ['dipendente', 'dipartimento'],
                            outputRows: [
                                { dipendente: 'Damiano', dipartimento: 'Ingegneria' },
                                { dipendente: 'Claudia', dipartimento: 'Ingegneria' },
                                { dipendente: 'Marco', dipartimento: 'Design' },
                                { dipendente: 'Gabriella', dipartimento: 'NULL' },
                            ],
                        },
                    },
                    {
                        badge: 'Step 2 · RIGHT JOIN: tutti i dipartimenti (anche Ricerca ← NULL)',
                        caption:
                            'Con RIGHT JOIN la tabella preservata è quella a destra (dipartimenti): Ricerca compare con dipendente = NULL, mentre Gabriella (a sinistra senza match) viene esclusa.',
                        commandSql:
                            'SELECT d.nome AS dipendente, dep.nome AS dipartimento FROM dipendenti d RIGHT JOIN dipartimenti dep ON d.dipartimento_id = dep.id;',
                        scene: {
                            kind: 'join-match',
                            joinLabel: 'RIGHT JOIN',
                            onLabel: 'ON d.dipartimento_id = dep.id',
                            leftTable: {
                                tableName: 'dipendenti',
                                alias: 'd',
                                role: 'Sinistra (4)',
                                columns: [
                                    { key: 'nome', label: 'nome' },
                                    { key: 'dipartimento_id', label: 'dipartimento_id', badge: 'FK', highlight: true },
                                ],
                                rows: [
                                    { id: 'l1', status: 'matched', cells: { nome: 'Damiano', dipartimento_id: '1' } },
                                    { id: 'l2', status: 'matched', cells: { nome: 'Claudia', dipartimento_id: '1' } },
                                    { id: 'l3', status: 'matched', cells: { nome: 'Marco', dipartimento_id: '2' } },
                                    { id: 'l4', status: 'excluded', cells: { nome: 'Gabriella', dipartimento_id: 'NULL' } },
                                ],
                            },
                            rightTable: {
                                tableName: 'dipartimenti',
                                alias: 'dep',
                                role: 'Destra · Preservata',
                                columns: [
                                    { key: 'id', label: 'id', badge: 'PK', highlight: true },
                                    { key: 'nome', label: 'nome' },
                                ],
                                rows: [
                                    { id: 'r1', status: 'matched', cells: { id: '1', nome: 'Ingegneria' } },
                                    { id: 'r2', status: 'matched', cells: { id: '2', nome: 'Design' } },
                                    { id: 'r3', status: 'preserved-null', cells: { id: '3', nome: 'Ricerca' } },
                                ],
                            },
                            edges: [
                                { id: 'rj-1', leftRowId: 'l1', rightRowId: 'r1', state: 'matched' },
                                { id: 'rj-2', leftRowId: 'l2', rightRowId: 'r1', state: 'matched' },
                                { id: 'rj-3', leftRowId: 'l3', rightRowId: 'r2', state: 'matched' },
                            ],
                            nullIndicators: [
                                { side: 'right', rowId: 'r3', label: 'NULL ←' },
                            ],
                            outputTitle: 'Risultato RIGHT JOIN (4 righe)',
                            outputColumns: ['dipendente', 'dipartimento'],
                            outputRows: [
                                { dipendente: 'Damiano', dipartimento: 'Ingegneria' },
                                { dipendente: 'Claudia', dipartimento: 'Ingegneria' },
                                { dipendente: 'Marco', dipartimento: 'Design' },
                                { dipendente: 'NULL', dipartimento: 'Ricerca' },
                            ],
                        },
                    },
                    {
                        badge: 'Step 3 · Pattern pratico: trovare i record scollegati (WHERE ... IS NULL)',
                        caption:
                            'Combinando LEFT JOIN con WHERE dep.id IS NULL scarti tutte le coppie abbinate e isoli solo le righe senza collegamento: utilissimo per trovare dipendenti senza reparto o clienti senza ordini.',
                        commandSql:
                            'SELECT d.nome AS dipendente FROM dipendenti d LEFT JOIN dipartimenti dep ON d.dipartimento_id = dep.id WHERE dep.id IS NULL;',
                        scene: {
                            kind: 'table-flow',
                            tableName: 'Output LEFT JOIN filtrato con WHERE dep.id IS NULL',
                            columns: [
                                { key: 'dipendente', label: 'dipendente', highlight: 'selected' },
                                { key: 'dep_id', label: 'dep.id (dopo LEFT JOIN)', highlight: 'selected' },
                            ],
                            rows: [
                                { id: '1', status: 'dimmed', cells: { dipendente: 'Damiano', dep_id: '1' } },
                                { id: '2', status: 'dimmed', cells: { dipendente: 'Claudia', dep_id: '1' } },
                                { id: '3', status: 'dimmed', cells: { dipendente: 'Marco', dep_id: '2' } },
                                { id: '4', status: 'matched', cells: { dipendente: 'Gabriella', dep_id: 'NULL' } },
                            ],
                            note: 'Consiglio: per coerenza di lettura molti sviluppatori preferiscono usare quasi sempre LEFT JOIN invertendo l’ordine delle tabelle invece di mescolare LEFT e RIGHT nella stessa query.',
                        },
                    },
                ],
            },
            {
                id: 'chained-joins-aliases',
                label: 'JOIN a catena & Alias',
                title: '4. JOIN a catena (3+ tabelle) e Alias di tabella (AS)',
                explanation:
                    'Le JOIN possono essere concatenate una dopo l’altra per attraversare più relazioni: da dipendenti passi a dipartimenti, e da dipartimenti passi a sedi. Quando più tabelle condividono colonne con lo stesso nome (come id o nome), scrivere semplicemente SELECT nome genera un errore di colonna ambigua: usare alias brevi di tabella (d, dep, s) e alias di colonna con AS rende la query priva di ambiguità e subito leggibile.',
                anatomyTitle: 'Anatomia di una JOIN a catena su 3 tabelle con alias',
                anatomyLines: [
                    {
                        tokens: [
                            {
                                id: 'ch-sel',
                                code: 'SELECT d.nome AS dipendente, dep.nome AS dipartimento, s.citta AS sede',
                                role: 'Prefissi + Alias di colonna (AS)',
                                description:
                                    'I prefissi d., dep. e s. risolvono ogni ambiguità tra colonne omonime; AS assegna nomi chiari alle colonne del risultato.',
                                color: 'emerald',
                            },
                        ],
                    },
                    {
                        tokens: [
                            {
                                id: 'ch-from',
                                code: 'FROM dipendenti d',
                                role: 'Tabella 1 (alias d)',
                                description: 'Punto di partenza della catena.',
                                color: 'sky',
                            },
                        ],
                    },
                    {
                        indent: 1,
                        tokens: [
                            {
                                id: 'ch-j1',
                                code: 'INNER JOIN dipartimenti dep ON d.dipartimento_id = dep.id',
                                role: 'Passo 1: dipendenti ⋈ dipartimenti',
                                description: 'Collega ogni dipendente al proprio dipartimento, portando con sé anche la colonna dep.sede_id.',
                                color: 'amber',
                            },
                        ],
                    },
                    {
                        indent: 1,
                        tokens: [
                            {
                                id: 'ch-j2',
                                code: 'INNER JOIN sedi s ON dep.sede_id = s.id',
                                role: 'Passo 2: dipartimenti ⋈ sedi',
                                description: 'Usa la Chiave Esterna dep.sede_id ottenuta nel passo precedente per risalire alla città della sede.',
                                color: 'purple',
                            },
                        ],
                        suffix: ';',
                    },
                ],
                frames: [
                    {
                        badge: 'Step 1 · Passo 1 della catena (dipendenti ⋈ dipartimenti)',
                        caption:
                            'PostgreSQL esegue prima il collegamento tra dipendenti e dipartimenti: oltre al nome del reparto, ogni riga ora ha accesso alla colonna dep.sede_id necessaria per il passo successivo.',
                        commandSql:
                            'FROM dipendenti d INNER JOIN dipartimenti dep ON d.dipartimento_id = dep.id',
                        scene: {
                            kind: 'join-match',
                            joinLabel: 'Passo 1 · INNER JOIN',
                            onLabel: 'ON d.dipartimento_id = dep.id',
                            leftTable: {
                                tableName: 'dipendenti',
                                alias: 'd',
                                role: 'Tabella 1',
                                columns: [
                                    { key: 'nome', label: 'nome' },
                                    { key: 'dipartimento_id', label: 'dipartimento_id', badge: 'FK', highlight: true },
                                ],
                                rows: [
                                    { id: 'c1', status: 'matched', cells: { nome: 'Damiano', dipartimento_id: '1' } },
                                    { id: 'c2', status: 'matched', cells: { nome: 'Claudia', dipartimento_id: '1' } },
                                    { id: 'c3', status: 'matched', cells: { nome: 'Marco', dipartimento_id: '2' } },
                                    { id: 'c4', status: 'excluded', cells: { nome: 'Gabriella', dipartimento_id: 'NULL' } },
                                ],
                            },
                            rightTable: {
                                tableName: 'dipartimenti',
                                alias: 'dep',
                                role: 'Tabella 2',
                                columns: [
                                    { key: 'id', label: 'id', badge: 'PK', highlight: true },
                                    { key: 'nome', label: 'nome' },
                                    { key: 'sede_id', label: 'sede_id', badge: 'FK' },
                                ],
                                rows: [
                                    { id: 'dep1', status: 'matched', cells: { id: '1', nome: 'Ingegneria', sede_id: '1' } },
                                    { id: 'dep2', status: 'matched', cells: { id: '2', nome: 'Design', sede_id: '2' } },
                                    { id: 'dep3', status: 'excluded', cells: { id: '3', nome: 'Ricerca', sede_id: '1' } },
                                ],
                            },
                            edges: [
                                { id: 'ch1-1', leftRowId: 'c1', rightRowId: 'dep1', state: 'matched' },
                                { id: 'ch1-2', leftRowId: 'c2', rightRowId: 'dep1', state: 'matched' },
                                { id: 'ch1-3', leftRowId: 'c3', rightRowId: 'dep2', state: 'matched' },
                            ],
                        },
                    },
                    {
                        badge: 'Step 2 · Passo 2 della catena (dipartimenti ⋈ sedi)',
                        caption:
                            'Ora dep.sede_id si aggancia a s.id in sedi: Ingegneria punta a Milano (1) e Design punta a Roma (2). Cagliari (3) non è collegata ad alcun dipartimento e resta fuori.',
                        commandSql:
                            'INNER JOIN sedi s ON dep.sede_id = s.id;',
                        scene: {
                            kind: 'join-match',
                            joinLabel: 'Passo 2 · INNER JOIN',
                            onLabel: 'ON dep.sede_id = s.id',
                            leftTable: {
                                tableName: 'dipartimenti',
                                alias: 'dep',
                                role: 'Tabella 2',
                                columns: [
                                    { key: 'nome', label: 'nome' },
                                    { key: 'sede_id', label: 'sede_id', badge: 'FK', highlight: true },
                                ],
                                rows: [
                                    { id: 'dep1', status: 'matched', cells: { nome: 'Ingegneria', sede_id: '1' } },
                                    { id: 'dep2', status: 'matched', cells: { nome: 'Design', sede_id: '2' } },
                                    { id: 'dep3', status: 'matched', cells: { nome: 'Ricerca', sede_id: '1' } },
                                ],
                            },
                            rightTable: {
                                tableName: 'sedi',
                                alias: 's',
                                role: 'Tabella 3',
                                columns: [
                                    { key: 'id', label: 'id', badge: 'PK', highlight: true },
                                    { key: 'citta', label: 'citta' },
                                ],
                                rows: [
                                    { id: 's1', status: 'matched', cells: { id: '1', citta: 'Milano' } },
                                    { id: 's2', status: 'matched', cells: { id: '2', citta: 'Roma' } },
                                    { id: 's3', status: 'excluded', cells: { id: '3', citta: 'Cagliari' } },
                                ],
                            },
                            edges: [
                                { id: 'ch2-1', leftRowId: 'dep1', rightRowId: 's1', state: 'matched' },
                                { id: 'ch2-2', leftRowId: 'dep2', rightRowId: 's2', state: 'matched' },
                                { id: 'ch2-3', leftRowId: 'dep3', rightRowId: 's1', state: 'dimmed' },
                            ],
                            outputTitle: 'Risultato finale su 3 tabelle (3 righe)',
                            outputColumns: ['dipendente', 'dipartimento', 'sede'],
                            outputRows: [
                                { dipendente: 'Damiano', dipartimento: 'Ingegneria', sede: 'Milano' },
                                { dipendente: 'Claudia', dipartimento: 'Ingegneria', sede: 'Milano' },
                                { dipendente: 'Marco', dipartimento: 'Design', sede: 'Roma' },
                            ],
                            note: 'Nota: senza prefissi come d.nome e dep.nome, PostgreSQL restituirebbe un errore di colonna ambigua ("column reference nome is ambiguous").',
                        },
                    },
                ],
            },
        ],
        summaryItems: [
            {
                command: 'CROSS JOIN',
                effect: 'Combina ogni riga della prima tabella con ogni riga della seconda (Prodotto Cartesiano N × M, senza ON).',
            },
            {
                command: 'INNER JOIN ... ON a.fk = b.pk',
                effect: 'Restituisce solo le coppie che soddisfano la condizione ON, scartando le righe senza corrispondenza.',
            },
            {
                command: 'LEFT JOIN / RIGHT JOIN',
                effect: 'Conserva tutte le righe del lato sinistro (o destro), riempiendo con NULL le colonne dell’altro lato quando manca un match.',
            },
            {
                command: 'Alias di tabella e colonna (d, dep, AS)',
                effect: 'Elimina le ambiguità su colonne omonime (id, nome) e rende leggibili le JOIN a catena su 3 o più tabelle.',
            },
        ],
        goldenRule:
            'Pensa sempre alla JOIN in due passi: prima chiediti quali colonne collegano le tabelle (ON fk = pk), poi decidi cosa fare delle righe senza corrispondenza (scartarle con INNER JOIN o conservarle con NULL usando LEFT/RIGHT JOIN).',
    },

    // =========================================================================
    // FASE 4.1 — ORDINE DI ESECUZIONE SQL, GROUP BY, HAVING E AGGREGAZIONI
    // =========================================================================
    'group-by-having': {
        conceptId: 'group-by-having',
        phaseLabel: 'Fase 4 · Aggregazioni & Transazioni',
        title: 'Ordine di Esecuzione SQL, GROUP BY, HAVING e Aggregazioni',
        subtitle:
            'Scoprire l’ordine reale in cui PostgreSQL elabora una query, raggruppare righe in bucket con GROUP BY, calcolare statistiche (COUNT, SUM, AVG, MIN, MAX) e distinguere WHERE da HAVING.',
        concepts: [
            {
                id: 'sql-execution-order',
                label: 'Ordine SQL',
                title: '1. L’Ordine Reale di Esecuzione SQL (Scrittura vs Motore)',
                explanation:
                    'Il mito più comune in SQL è pensare che PostgreSQL legga la query dall’alto in basso, partendo da SELECT. In realtà il motore segue sempre una pipeline precisa in 9 passaggi: apre le tabelle (FROM), le unisce (JOIN), scarta singole righe (WHERE), forma i gruppi (GROUP BY), calcola le aggregazioni, filtra i gruppi (HAVING), e solo al 7° passo applica SELECT (con i suoi alias, cioè i nomi temporanei creati con AS), seguito da ORDER BY e LIMIT.',
                anatomyTitle: 'Come scriviamo una query vs quando PostgreSQL esegue ogni clausola',
                anatomyLines: [
                    {
                        tokens: [
                            {
                                id: 'eo-sel',
                                code: 'SELECT categoria, SUM(importo) AS totale',
                                role: 'Scritta per 1ª → Eseguita allo Step 7',
                                description:
                                    'Anche se la scrivi in cima, viene valutata solo dopo FROM, JOIN, WHERE, GROUP BY e HAVING. Ecco perché l’alias (nome temporaneo) "totale" non esiste ancora dentro WHERE.',
                                color: 'amber',
                            },
                        ],
                    },
                    {
                        tokens: [
                            {
                                id: 'eo-from',
                                code: 'FROM vendite v',
                                role: 'Scritta per 2ª → Eseguita allo Step 1',
                                description: 'È il vero punto di partenza: PostgreSQL carica le righe della tabella vendite.',
                                color: 'emerald',
                            },
                            {
                                id: 'eo-join',
                                code: 'INNER JOIN agenti a ON v.agente_id = a.id',
                                role: 'Scritta per 3ª → Eseguita allo Step 2',
                                description:
                                    'Unisce le tabelle prima del filtro WHERE: così WHERE può filtrare colonne provenienti da entrambe le tabelle.',
                                color: 'sky',
                            },
                        ],
                    },
                    {
                        tokens: [
                            {
                                id: 'eo-where',
                                code: "WHERE v.stato = 'completato'",
                                role: 'Scritta per 4ª → Eseguita allo Step 3',
                                description:
                                    'Valuta ogni singola riga prima che i gruppi esistano. Non vede né le aggregazioni né gli alias definiti nella SELECT.',
                                color: 'rose',
                            },
                        ],
                    },
                    {
                        tokens: [
                            {
                                id: 'eo-gb',
                                code: 'GROUP BY categoria',
                                role: 'Scritta per 5ª → Eseguita allo Step 4 (+ Step 5 Aggregazioni)',
                                description:
                                    'Smista le righe sopravvissute a WHERE in contenitori separati (bucket) e calcola su ciascuno funzioni come COUNT e SUM.',
                                color: 'emerald',
                            },
                            {
                                id: 'eo-hav',
                                code: 'HAVING COUNT(*) >= 2',
                                role: 'Scritta per 6ª → Eseguita allo Step 6',
                                description: 'Filtra interi bucket dopo che le aggregazioni sono state calcolate.',
                                color: 'purple',
                            },
                        ],
                    },
                    {
                        tokens: [
                            {
                                id: 'eo-ob',
                                code: 'ORDER BY totale DESC',
                                role: 'Scritta per 7ª → Eseguita allo Step 8',
                                description:
                                    'Gira DOPO la SELECT (Step 7): per questo può usare tranquillamente l’alias "totale" definito nella SELECT.',
                                color: 'sky',
                            },
                            {
                                id: 'eo-lim',
                                code: 'LIMIT 5',
                                role: 'Scritta per 8ª → Eseguita allo Step 9',
                                description: 'Taglia il risultato finale già ordinato, restituendo al massimo 5 righe.',
                                color: 'slate',
                            },
                        ],
                        suffix: ';',
                    },
                ],
                frames: [
                    {
                        badge: 'Step 1 · Ordine di Scrittura vs Ordine di Esecuzione',
                        caption:
                            'A sinistra l’ordine in cui scrivi il codice SQL; a destra il numero reale dello Step in cui PostgreSQL lo esegue. Nota il salto di SELECT (scritta per 1ª, eseguita per 7ª).',
                        scene: {
                            kind: 'execution-pipeline',
                            pipelineSteps: [
                                { step: 1, clause: 'FROM', status: 'highlight' },
                                { step: 2, clause: 'JOIN', status: 'active' },
                                { step: 3, clause: 'WHERE', status: 'active' },
                                { step: 4, clause: 'GROUP BY', status: 'active' },
                                { step: 5, clause: 'Aggregazioni', status: 'active' },
                                { step: 6, clause: 'HAVING', status: 'active' },
                                { step: 7, clause: 'SELECT', status: 'highlight' },
                                { step: 8, clause: 'ORDER BY', status: 'active' },
                                { step: 9, clause: 'LIMIT', status: 'active' },
                            ],
                            orderComparison: [
                                { writtenOrder: 1, clause: 'SELECT', snippet: 'SELECT categoria, SUM(importo) AS totale', execStep: 7, role: 'Proietta colonne e crea gli alias AS', highlight: true },
                                { writtenOrder: 2, clause: 'FROM', snippet: 'FROM vendite v', execStep: 1, role: 'Carica la tabella iniziale' },
                                { writtenOrder: 3, clause: 'JOIN', snippet: 'INNER JOIN agenti a ON ...', execStep: 2, role: 'Abbina le righe tra tabelle' },
                                { writtenOrder: 4, clause: 'WHERE', snippet: "WHERE v.stato = 'completato'", execStep: 3, role: 'Filtra singole righe (non vede gli alias SELECT)' },
                                { writtenOrder: 5, clause: 'GROUP BY', snippet: 'GROUP BY categoria', execStep: 4, role: 'Crea i bucket (+ Step 5 Aggregazioni)' },
                                { writtenOrder: 6, clause: 'HAVING', snippet: 'HAVING COUNT(*) >= 2', execStep: 6, role: 'Filtra interi bucket aggregati' },
                                { writtenOrder: 7, clause: 'ORDER BY', snippet: 'ORDER BY totale DESC', execStep: 8, role: 'Ordina il risultato (vede gli alias SELECT)', highlight: true },
                                { writtenOrder: 8, clause: 'LIMIT', snippet: 'LIMIT 5', execStep: 9, role: 'Restituisce solo le prime N righe' },
                            ],
                            note: 'Nota: memorizzare questo ordine elimina il 90% degli errori più frequenti su alias, WHERE e GROUP BY.',
                        },
                    },
                    {
                        badge: 'Step 2 · Le 2 conseguenze pratiche immediate',
                        caption:
                            'Conseguenza A: l’alias totale nasce allo Step 7 (SELECT), quindi funziona in ORDER BY (Step 8) ma genera errore in WHERE (Step 3). Conseguenza B: JOIN gira allo Step 2, quindi WHERE (Step 3) vede già le colonne di entrambe le tabelle.',
                        commandSql:
                            "SELECT a.nome AS agente, v.importo * 1.22 AS lordo FROM vendite v INNER JOIN agenti a ON v.agente_id = a.id WHERE a.area = 'Nord' ORDER BY lordo DESC;",
                        scene: {
                            kind: 'execution-pipeline',
                            pipelineSteps: [
                                { step: 1, clause: 'FROM', badge: 'vendite', status: 'active' },
                                { step: 2, clause: 'JOIN', badge: 'agenti', status: 'highlight' },
                                { step: 3, clause: 'WHERE', badge: "a.area='Nord'", status: 'highlight' },
                                { step: 4, clause: 'GROUP BY', status: 'inactive' },
                                { step: 5, clause: 'Aggregazioni', status: 'inactive' },
                                { step: 6, clause: 'HAVING', status: 'inactive' },
                                { step: 7, clause: 'SELECT', badge: 'AS lordo', status: 'highlight' },
                                { step: 8, clause: 'ORDER BY', badge: 'lordo DESC', status: 'highlight' },
                                { step: 9, clause: 'LIMIT', status: 'inactive' },
                            ],
                            orderComparison: [
                                { writtenOrder: 2, clause: 'JOIN (Step 2) → WHERE (Step 3)', snippet: "WHERE a.area = 'Nord'", execStep: 3, role: 'Funziona perché agenti (a) è già stata unita allo Step 2.', highlight: true },
                                { writtenOrder: 1, clause: 'SELECT (Step 7) → ORDER BY (Step 8)', snippet: 'ORDER BY lordo DESC', execStep: 8, role: 'Funziona perché l’alias lordo è stato calcolato allo Step 7.', highlight: true },
                                { writtenOrder: 4, clause: 'WHERE (Step 3) su alias SELECT', snippet: 'WHERE lordo > 1000  ✗', execStep: 3, role: 'Errore! Allo Step 3 l’alias lordo non esiste ancora.' },
                            ],
                            note: 'Consiglio: se devi filtrare su un calcolo in WHERE, ripeti l’espressione (es. v.importo * 1.22 > 1000) invece dell’alias della SELECT.',
                        },
                    },
                ],
            },
            {
                id: 'aggregate-functions',
                label: 'Aggregazioni',
                title: '2. Funzioni di Aggregazione (COUNT, SUM, AVG, MIN, MAX) e trappola NULL',
                explanation:
                    'Una funzione di aggregazione prende molte righe in ingresso e le comprime in un singolo valore riassuntivo: COUNT conta, SUM somma, AVG calcola la media, MIN trova il minimo e MAX il massimo. Attenzione ai valori NULL (celle vuote/sconosciute): COUNT(*) conta tutte le righe, mentre COUNT(colonna) ignora le righe dove quella colonna è NULL.',
                anatomyTitle: 'Anatomia delle funzioni di aggregazione su tutta la tabella',
                anatomyLines: [
                    {
                        tokens: [
                            { id: 'ag-sel', code: 'SELECT', role: 'Proiezione aggregata', description: 'Senza GROUP BY, tutta la tabella diventa un unico grande bucket e la query restituisce 1 sola riga.', color: 'emerald' },
                            { id: 'ag-cstar', code: 'COUNT(*) AS righe_totali', role: 'Conta tutte le righe', description: 'Include ogni riga presente, anche se contiene valori NULL in alcune colonne.', color: 'emerald' },
                            { id: 'ag-ccol', code: ', COUNT(codice_promo) AS con_promo', role: 'Conta solo i NON NULL', description: 'Salta automaticamente tutte le righe in cui codice_promo è NULL.', color: 'amber' },
                        ],
                    },
                    {
                        indent: 1,
                        tokens: [
                            { id: 'ag-sum', code: 'SUM(importo) AS totale', role: 'Somma', description: 'Somma tutti i valori numerici non NULL della colonna importo.', color: 'sky' },
                            { id: 'ag-avg', code: ', AVG(importo) AS media', role: 'Media aritmetica', description: 'Calcola la media dividendo la somma solo per il numero di valori non NULL.', color: 'purple' },
                            { id: 'ag-mm', code: ', MIN(importo), MAX(importo)', role: 'Estremi', description: 'Restituiscono rispettivamente il valore più piccolo e il più grande.', color: 'amber' },
                        ],
                    },
                    {
                        tokens: [
                            { id: 'ag-from', code: 'FROM vendite', role: 'Step 1 · Sorgente', description: 'Legge tutte le 8 vendite presenti nella tabella.', color: 'slate' },
                        ],
                        suffix: ';',
                    },
                ],
                frames: [
                    {
                        badge: 'Step 1 · Collassare 8 righe in 1 bucket unico',
                        caption:
                            'Senza clausola GROUP BY, PostgreSQL raccoglie tutte le 8 righe di vendite in un singolo bucket ("Tutta la tabella") e calcola su di esso COUNT, SUM, AVG, MIN e MAX.',
                        commandSql:
                            'SELECT COUNT(*) AS righe, SUM(importo) AS totale, AVG(importo) AS media, MIN(importo) AS min_imp, MAX(importo) AS max_imp FROM vendite;',
                        scene: {
                            kind: 'execution-pipeline',
                            pipelineSteps: [
                                { step: 1, clause: 'FROM', badge: '8 righe', status: 'active' },
                                { step: 4, clause: 'GROUP BY', badge: '1 bucket', status: 'active' },
                                { step: 5, clause: 'Aggregazioni', badge: '5 funz.', status: 'highlight' },
                                { step: 7, clause: 'SELECT', badge: '1 riga', status: 'active' },
                            ],
                            bucketsStage: {
                                title: 'Bucket unico (nessun GROUP BY specificato)',
                                buckets: [
                                    {
                                        id: 'all',
                                        keyLabel: 'Tutta la tabella · vendite (8 righe)',
                                        rows: [
                                            { id: 'r1', text: '#1 Software · 1200 · completato · SPRING10' },
                                            { id: 'r2', text: '#2 Software · 1800 · completato · NULL', highlightNull: true },
                                            { id: 'r3', text: '#3 Software · 900 · completato · WELCOME' },
                                            { id: 'r4', text: '#4 Software · 2500 · annullato · NULL', highlightNull: true },
                                            { id: 'r5', text: '#5 Hardware · 400 · completato · NULL', highlightNull: true },
                                            { id: 'r6', text: '#6 Hardware · 600 · completato · PRO20' },
                                            { id: 'r7', text: '#7 Servizi · 300 · completato · NULL', highlightNull: true },
                                            { id: 'r8', text: '#8 Servizi · 500 · annullato · NULL', highlightNull: true },
                                        ],
                                        aggregates: [
                                            { label: 'COUNT(*)', value: '8', accent: 'emerald' },
                                            { label: 'SUM(importo)', value: '8200', accent: 'sky' },
                                            { label: 'AVG(importo)', value: '1025', accent: 'purple' },
                                            { label: 'MIN(importo)', value: '300', accent: 'amber' },
                                            { label: 'MAX(importo)', value: '2500', accent: 'amber' },
                                        ],
                                        status: 'normal',
                                    },
                                ],
                            },
                            outputTitle: 'Risultato finale (1 sola riga riassuntiva)',
                            outputColumns: ['righe', 'totale', 'media', 'min_imp', 'max_imp'],
                            outputRows: [
                                { righe: '8', totale: '8200.00', media: '1025.00', min_imp: '300.00', max_imp: '2500.00' },
                            ],
                        },
                    },
                    {
                        badge: 'Step 2 · Trappola reale: COUNT(*) vs COUNT(codice_promo)',
                        caption:
                            'Su 8 vendite, solo 3 hanno un codice promozionale valorizzato (SPRING10, WELCOME, PRO20) mentre 5 hanno NULL. Per questo COUNT(*) restituisce 8 e COUNT(codice_promo) restituisce 3.',
                        commandSql:
                            'SELECT COUNT(*) AS tutte_le_righe, COUNT(codice_promo) AS solo_con_promo FROM vendite;',
                        scene: {
                            kind: 'execution-pipeline',
                            inputStage: {
                                title: 'Confronto valori in codice_promo (5 NULL ignorati da COUNT(colonna))',
                                filterBadge: 'NULL esclusi da COUNT(codice_promo)',
                                columns: ['id', 'categoria', 'importo', 'codice_promo'],
                                rows: [
                                    { id: '1', status: 'kept', badge: 'Contata', cells: { id: '1', categoria: 'Software', importo: '1200', codice_promo: 'SPRING10' } },
                                    { id: '2', status: 'excluded', badge: 'Ignorata', cells: { id: '2', categoria: 'Software', importo: '1800', codice_promo: 'NULL' } },
                                    { id: '3', status: 'kept', badge: 'Contata', cells: { id: '3', categoria: 'Software', importo: '900', codice_promo: 'WELCOME' } },
                                    { id: '4', status: 'excluded', badge: 'Ignorata', cells: { id: '4', categoria: 'Software', importo: '2500', codice_promo: 'NULL' } },
                                    { id: '5', status: 'excluded', badge: 'Ignorata', cells: { id: '5', categoria: 'Hardware', importo: '400', codice_promo: 'NULL' } },
                                    { id: '6', status: 'kept', badge: 'Contata', cells: { id: '6', categoria: 'Hardware', importo: '600', codice_promo: 'PRO20' } },
                                    { id: '7', status: 'excluded', badge: 'Ignorata', cells: { id: '7', categoria: 'Servizi', importo: '300', codice_promo: 'NULL' } },
                                    { id: '8', status: 'excluded', badge: 'Ignorata', cells: { id: '8', categoria: 'Servizi', importo: '500', codice_promo: 'NULL' } },
                                ],
                            },
                            outputTitle: 'Differenza tra COUNT(*) e COUNT(colonna)',
                            outputColumns: ['tutte_le_righe', 'solo_con_promo'],
                            outputRows: [{ tutte_le_righe: '8', solo_con_promo: '3' }],
                            note: 'Nota: anche SUM, AVG, MIN e MAX ignorano sempre i valori NULL. Se vuoi contare solo i valori unici, puoi scrivere COUNT(DISTINCT categoria).',
                        },
                    },
                ],
            },
            {
                id: 'group-by-buckets',
                label: 'GROUP BY',
                title: '3. GROUP BY — Smistare nei Bucket e Regola d’Oro (SQLSTATE 42803)',
                explanation:
                    'Con GROUP BY dividi le righe in tanti contenitori (bucket) quanti sono i valori distinti della colonna scelta, e le aggregazioni vengono calcolate separatamente su ogni bucket. Da qui nasce la regola d’oro di PostgreSQL: ogni colonna nella SELECT che NON è dentro una funzione di aggregazione deve comparire nel GROUP BY, altrimenti il database blocca la query con codice di errore SQLSTATE 42803.',
                anatomyTitle: 'Anatomia di un raggruppamento per categoria',
                anatomyLines: [
                    {
                        tokens: [
                            { id: 'gb-sel', code: 'SELECT', role: 'Step 7 · Proiezione', description: 'Mostra la chiave del bucket e i risultati aggregati di ciascun gruppo.', color: 'emerald' },
                            { id: 'gb-key', code: 'categoria', role: 'Colonna chiave del bucket', description: 'È presente anche nel GROUP BY, quindi PostgreSQL conosce l’unico valore del gruppo.', color: 'amber' },
                            { id: 'gb-aggs', code: ', COUNT(*) AS num_vendite, SUM(importo) AS totale', role: 'Step 5 · Aggregazioni per bucket', description: 'Vengono calcolate separatamente dentro Software, Hardware e Servizi.', color: 'sky' },
                        ],
                    },
                    {
                        tokens: [
                            { id: 'gb-from', code: 'FROM vendite', role: 'Step 1 · Sorgente', description: 'Carica le 8 righe della tabella vendite.', color: 'slate' },
                            { id: 'gb-clause', code: 'GROUP BY categoria', role: 'Step 4 · Creazione bucket', description: 'Crea un bucket distinto per ogni categoria trovata (Software, Hardware, Servizi).', color: 'emerald' },
                        ],
                        suffix: ';',
                    },
                ],
                frames: [
                    {
                        badge: 'Step 1 · Smistamento nei 3 bucket per categoria',
                        caption:
                            'PostgreSQL guarda la colonna categoria di ciascuna delle 8 righe, crea 3 bucket separati (Software, Hardware, Servizi) e calcola COUNT(*) e SUM(importo) indipendentemente per ogni bucket.',
                        commandSql:
                            'SELECT categoria, COUNT(*) AS num_vendite, SUM(importo) AS totale FROM vendite GROUP BY categoria;',
                        scene: {
                            kind: 'execution-pipeline',
                            pipelineSteps: [
                                { step: 1, clause: 'FROM', badge: '8 righe', status: 'active' },
                                { step: 4, clause: 'GROUP BY', badge: '3 bucket', status: 'highlight' },
                                { step: 5, clause: 'Aggregazioni', badge: 'COUNT, SUM', status: 'highlight' },
                                { step: 7, clause: 'SELECT', badge: '3 righe', status: 'active' },
                            ],
                            bucketsStage: {
                                title: 'Step 4–5 · Bucket creati da GROUP BY categoria',
                                buckets: [
                                    {
                                        id: 'b-sw',
                                        keyLabel: "categoria = 'Software'",
                                        rows: [
                                            { id: '1', text: '#1 · 1200.00 · completato' },
                                            { id: '2', text: '#2 · 1800.00 · completato' },
                                            { id: '3', text: '#3 · 900.00 · completato' },
                                            { id: '4', text: '#4 · 2500.00 · annullato' },
                                        ],
                                        aggregates: [
                                            { label: 'COUNT(*)', value: '4', accent: 'emerald' },
                                            { label: 'SUM(importo)', value: '6400', accent: 'sky' },
                                        ],
                                        status: 'normal',
                                    },
                                    {
                                        id: 'b-hw',
                                        keyLabel: "categoria = 'Hardware'",
                                        rows: [
                                            { id: '5', text: '#5 · 400.00 · completato' },
                                            { id: '6', text: '#6 · 600.00 · completato' },
                                        ],
                                        aggregates: [
                                            { label: 'COUNT(*)', value: '2', accent: 'emerald' },
                                            { label: 'SUM(importo)', value: '1000', accent: 'sky' },
                                        ],
                                        status: 'normal',
                                    },
                                    {
                                        id: 'b-sv',
                                        keyLabel: "categoria = 'Servizi'",
                                        rows: [
                                            { id: '7', text: '#7 · 300.00 · completato' },
                                            { id: '8', text: '#8 · 500.00 · annullato' },
                                        ],
                                        aggregates: [
                                            { label: 'COUNT(*)', value: '2', accent: 'emerald' },
                                            { label: 'SUM(importo)', value: '800', accent: 'sky' },
                                        ],
                                        status: 'normal',
                                    },
                                ],
                            },
                            outputTitle: 'Risultato finale (1 riga per ogni bucket)',
                            outputColumns: ['categoria', 'num_vendite', 'totale'],
                            outputRows: [
                                { categoria: 'Software', num_vendite: '4', totale: '6400.00' },
                                { categoria: 'Hardware', num_vendite: '2', totale: '1000.00' },
                                { categoria: 'Servizi', num_vendite: '2', totale: '800.00' },
                            ],
                        },
                    },
                    {
                        badge: 'Step 2 · Perché scatta SQLSTATE 42803 (colonna ambigua)',
                        caption:
                            'Se chiedi SELECT categoria, stato, COUNT(*) raggruppando solo per categoria, dentro il bucket Software ci sono sia vendite "completato" sia "annullato": PostgreSQL non può indovinare quale stampare e blocca la query.',
                        commandSql:
                            'SELECT categoria, stato, COUNT(*) FROM vendite GROUP BY categoria;  -- ERRORE 42803!',
                        scene: {
                            kind: 'execution-pipeline',
                            pipelineSteps: [
                                { step: 1, clause: 'FROM', badge: '8 righe', status: 'active' },
                                { step: 4, clause: 'GROUP BY', badge: 'BLOCCO 42803', status: 'blocked' },
                                { step: 7, clause: 'SELECT', badge: 'stato?', status: 'inactive' },
                            ],
                            errorBlock: {
                                sqlState: '42803',
                                stageLabel: 'Step 4 · GROUP BY',
                                title: 'column "vendite.stato" must appear in the GROUP BY clause or be used in an aggregate function',
                                detail:
                                    'Dentro il bucket Software convivono stato = "completato" (3 righe) e stato = "annullato" (1 riga). Per risolvere: aggiungi stato al GROUP BY (GROUP BY categoria, stato) oppure rimuovila dalla SELECT.',
                            },
                            note: 'Regola d’oro: ogni colonna nella SELECT deve stare nel GROUP BY oppure dentro una funzione di aggregazione (COUNT, SUM, AVG, MIN, MAX).',
                        },
                    },
                ],
            },
            {
                id: 'where-vs-having',
                label: 'WHERE vs HAVING',
                title: '4. WHERE vs HAVING e Pipeline Completa con JOIN',
                explanation:
                    'WHERE e HAVING filtrano entrambi i dati, ma in due momenti completamente diversi della pipeline: WHERE gira allo Step 3 e scarta singole righe PRIMA che entrino nei bucket; HAVING gira allo Step 6 e scarta interi bucket DOPO che SUM, COUNT o AVG sono stati calcolati. Per questo non puoi mai scrivere COUNT(*) o SUM(...) dentro WHERE (errore SQLSTATE 42803).',
                anatomyTitle: 'Anatomia della pipeline completa (JOIN + WHERE + GROUP BY + HAVING + ORDER BY)',
                anatomyLines: [
                    {
                        tokens: [
                            { id: 'wh-sel', code: 'SELECT a.nome AS agente, SUM(v.importo) AS totale, AVG(v.importo) AS media', role: 'Step 7 · Proiezione', description: 'Mostra nome agente, somma e media dei suoi ordini completati.', color: 'amber' },
                        ],
                    },
                    {
                        tokens: [
                            { id: 'wh-from', code: 'FROM vendite v', role: 'Step 1 · Sorgente', description: 'Carica le 8 vendite.', color: 'slate' },
                            { id: 'wh-join', code: 'INNER JOIN agenti a ON v.agente_id = a.id', role: 'Step 2 · Unione', description: 'Collega ogni vendita al nome del proprio agente.', color: 'sky' },
                        ],
                    },
                    {
                        tokens: [
                            { id: 'wh-where', code: "WHERE v.stato = 'completato'", role: 'Step 3 · Filtro righe singole', description: 'Elimina subito le 2 vendite annullate prima che falsino somme e medie.', color: 'rose' },
                        ],
                    },
                    {
                        tokens: [
                            { id: 'wh-gb', code: 'GROUP BY a.nome', role: 'Step 4–5 · Bucket e calcoli', description: 'Crea un bucket per ciascun agente (Claudia, Damiano, Marco, Gabriella) e calcola SUM e AVG.', color: 'emerald' },
                        ],
                    },
                    {
                        tokens: [
                            { id: 'wh-hav', code: 'HAVING SUM(v.importo) >= 1000', role: 'Step 6 · Filtro bucket interi', description: 'Tiene solo i bucket con totale >= 1000 (scarta Marco e Gabriella).', color: 'purple' },
                            { id: 'wh-ob', code: 'ORDER BY totale DESC', role: 'Step 8 · Ordinamento', description: 'Ordina i bucket ammessi dal totale più alto al più basso.', color: 'sky' },
                        ],
                        suffix: ';',
                    },
                ],
                frames: [
                    {
                        badge: 'Step 1 · WHERE elimina 2 righe singole PRIMA dei bucket',
                        caption:
                            "Allo Step 3, WHERE stato = 'completato' elimina le righe #4 (Software 2500 annullato) e #8 (Servizi 500 annullato). Solo le 6 righe superstiti entrano nel GROUP BY.",
                        commandSql:
                            "SELECT categoria, COUNT(*) AS num_vendite, SUM(importo) AS totale FROM vendite WHERE stato = 'completato' GROUP BY categoria;",
                        scene: {
                            kind: 'execution-pipeline',
                            pipelineSteps: [
                                { step: 1, clause: 'FROM', badge: '8 righe', status: 'active' },
                                { step: 3, clause: 'WHERE', badge: '6 ok (-2)', status: 'highlight' },
                                { step: 4, clause: 'GROUP BY', badge: '3 bucket', status: 'active' },
                                { step: 5, clause: 'Aggregazioni', badge: 'COUNT, SUM', status: 'active' },
                            ],
                            inputStage: {
                                title: "Step 3 · WHERE stato = 'completato'",
                                filterBadge: '2 righe scartate prima del GROUP BY',
                                columns: ['id', 'categoria', 'importo', 'stato'],
                                rows: [
                                    { id: '1', status: 'kept', badge: 'Passa', cells: { id: '1', categoria: 'Software', importo: '1200', stato: 'completato' } },
                                    { id: '2', status: 'kept', badge: 'Passa', cells: { id: '2', categoria: 'Software', importo: '1800', stato: 'completato' } },
                                    { id: '3', status: 'kept', badge: 'Passa', cells: { id: '3', categoria: 'Software', importo: '900', stato: 'completato' } },
                                    { id: '4', status: 'excluded', badge: 'Scartata', cells: { id: '4', categoria: 'Software', importo: '2500', stato: 'annullato' } },
                                    { id: '5', status: 'kept', badge: 'Passa', cells: { id: '5', categoria: 'Hardware', importo: '400', stato: 'completato' } },
                                    { id: '6', status: 'kept', badge: 'Passa', cells: { id: '6', categoria: 'Hardware', importo: '600', stato: 'completato' } },
                                    { id: '7', status: 'kept', badge: 'Passa', cells: { id: '7', categoria: 'Servizi', importo: '300', stato: 'completato' } },
                                    { id: '8', status: 'excluded', badge: 'Scartata', cells: { id: '8', categoria: 'Servizi', importo: '500', stato: 'annullato' } },
                                ],
                            },
                            note: 'Osserva l’impatto: grazie a WHERE, la somma di Software scende da 6400 a 3900 (escludendo i 2500 annullati).',
                        },
                    },
                    {
                        badge: 'Step 2 · HAVING elimina il bucket intero "Servizi" DOPO COUNT(*)',
                        caption:
                            'Dopo aver formato i 3 bucket dalle 6 righe completate, HAVING COUNT(*) >= 2 valuta il conteggio di ogni gruppo: Software (3) e Hardware (2) passano, mentre l’intero bucket Servizi (1) viene scartato.',
                        commandSql:
                            "SELECT categoria, COUNT(*) AS num_vendite, SUM(importo) AS totale FROM vendite WHERE stato = 'completato' GROUP BY categoria HAVING COUNT(*) >= 2;",
                        scene: {
                            kind: 'execution-pipeline',
                            pipelineSteps: [
                                { step: 1, clause: 'FROM', badge: '8 righe', status: 'active' },
                                { step: 3, clause: 'WHERE', badge: '6 ok (-2)', status: 'active' },
                                { step: 4, clause: 'GROUP BY', badge: '3 bucket', status: 'active' },
                                { step: 5, clause: 'Aggregazioni', badge: 'COUNT, SUM', status: 'active' },
                                { step: 6, clause: 'HAVING', badge: '2 ok (-1)', status: 'highlight' },
                                { step: 7, clause: 'SELECT', badge: '2 righe', status: 'active' },
                            ],
                            bucketsStage: {
                                title: 'Step 4–6 · Bucket dopo WHERE + filtro HAVING',
                                havingBadge: 'HAVING COUNT(*) >= 2',
                                buckets: [
                                    {
                                        id: 'h-sw',
                                        keyLabel: "categoria = 'Software'",
                                        rows: [
                                            { id: '1', text: '#1 · 1200.00' },
                                            { id: '2', text: '#2 · 1800.00' },
                                            { id: '3', text: '#3 · 900.00' },
                                        ],
                                        aggregates: [
                                            { label: 'COUNT(*)', value: '3', accent: 'emerald' },
                                            { label: 'SUM(importo)', value: '3900', accent: 'sky' },
                                        ],
                                        status: 'accepted',
                                        statusBadge: 'Ammesso (3 >= 2)',
                                    },
                                    {
                                        id: 'h-hw',
                                        keyLabel: "categoria = 'Hardware'",
                                        rows: [
                                            { id: '5', text: '#5 · 400.00' },
                                            { id: '6', text: '#6 · 600.00' },
                                        ],
                                        aggregates: [
                                            { label: 'COUNT(*)', value: '2', accent: 'emerald' },
                                            { label: 'SUM(importo)', value: '1000', accent: 'sky' },
                                        ],
                                        status: 'accepted',
                                        statusBadge: 'Ammesso (2 >= 2)',
                                    },
                                    {
                                        id: 'h-sv',
                                        keyLabel: "categoria = 'Servizi'",
                                        rows: [{ id: '7', text: '#7 · 300.00' }],
                                        aggregates: [
                                            { label: 'COUNT(*)', value: '1', accent: 'emerald' },
                                            { label: 'SUM(importo)', value: '300', accent: 'sky' },
                                        ],
                                        status: 'rejected',
                                        statusBadge: 'Scartato da HAVING (1 < 2)',
                                    },
                                ],
                            },
                            outputTitle: 'Risultato finale (2 categorie ammesse)',
                            outputColumns: ['categoria', 'num_vendite', 'totale'],
                            outputRows: [
                                { categoria: 'Software', num_vendite: '3', totale: '3900.00' },
                                { categoria: 'Hardware', num_vendite: '2', totale: '1000.00' },
                            ],
                        },
                    },
                    {
                        badge: 'Step 3 · Pipeline Completa con JOIN + WHERE + GROUP BY + HAVING + ORDER BY',
                        caption:
                            'Unendo vendite e agenti allo Step 2, filtrando stato = "completato" allo Step 3 e raggruppando per agente (a.nome), solo Claudia (2100) e Damiano (1600) superano HAVING SUM(v.importo) >= 1000.',
                        commandSql:
                            "SELECT a.nome AS agente, SUM(v.importo) AS totale, AVG(v.importo) AS media FROM vendite v INNER JOIN agenti a ON v.agente_id = a.id WHERE v.stato = 'completato' GROUP BY a.nome HAVING SUM(v.importo) >= 1000 ORDER BY totale DESC;",
                        scene: {
                            kind: 'execution-pipeline',
                            pipelineSteps: [
                                { step: 1, clause: 'FROM', badge: '8 righe', status: 'active' },
                                { step: 2, clause: 'JOIN', badge: 'vendite ⋈ agenti', status: 'active' },
                                { step: 3, clause: 'WHERE', badge: '6 ok (-2)', status: 'active' },
                                { step: 4, clause: 'GROUP BY', badge: '4 bucket', status: 'active' },
                                { step: 5, clause: 'Aggregazioni', badge: 'SUM, AVG', status: 'active' },
                                { step: 6, clause: 'HAVING', badge: '2 ok (-2)', status: 'highlight' },
                                { step: 7, clause: 'SELECT', badge: '2 righe', status: 'active' },
                                { step: 8, clause: 'ORDER BY', badge: 'totale DESC', status: 'highlight' },
                            ],
                            bucketsStage: {
                                title: 'Bucket per agente (a.nome) dopo JOIN e WHERE',
                                havingBadge: 'HAVING SUM(v.importo) >= 1000',
                                buckets: [
                                    {
                                        id: 'ag-cl',
                                        keyLabel: "a.nome = 'Claudia'",
                                        rows: [
                                            { id: '2', text: 'Software · 1800.00' },
                                            { id: '7', text: 'Servizi · 300.00' },
                                        ],
                                        aggregates: [
                                            { label: 'SUM', value: '2100', accent: 'sky' },
                                            { label: 'AVG', value: '1050', accent: 'purple' },
                                        ],
                                        status: 'accepted',
                                        statusBadge: 'Ammesso',
                                    },
                                    {
                                        id: 'ag-da',
                                        keyLabel: "a.nome = 'Damiano'",
                                        rows: [
                                            { id: '1', text: 'Software · 1200.00' },
                                            { id: '5', text: 'Hardware · 400.00' },
                                        ],
                                        aggregates: [
                                            { label: 'SUM', value: '1600', accent: 'sky' },
                                            { label: 'AVG', value: '800', accent: 'purple' },
                                        ],
                                        status: 'accepted',
                                        statusBadge: 'Ammesso',
                                    },
                                    {
                                        id: 'ag-ma',
                                        keyLabel: "a.nome = 'Marco'",
                                        rows: [{ id: '3', text: 'Software · 900.00' }],
                                        aggregates: [
                                            { label: 'SUM', value: '900', accent: 'sky' },
                                            { label: 'AVG', value: '900', accent: 'purple' },
                                        ],
                                        status: 'rejected',
                                        statusBadge: 'Scartato da HAVING',
                                    },
                                    {
                                        id: 'ag-ga',
                                        keyLabel: "a.nome = 'Gabriella'",
                                        rows: [{ id: '6', text: 'Hardware · 600.00' }],
                                        aggregates: [
                                            { label: 'SUM', value: '600', accent: 'sky' },
                                            { label: 'AVG', value: '600', accent: 'purple' },
                                        ],
                                        status: 'rejected',
                                        statusBadge: 'Scartato da HAVING',
                                    },
                                ],
                            },
                            outputTitle: 'Risultato finale ordinato per totale decrescente',
                            outputBadges: ['Ordinato (ORDER BY totale DESC)'],
                            outputColumns: ['agente', 'totale', 'media'],
                            outputRows: [
                                { agente: 'Claudia', totale: '2100.00', media: '1050.00' },
                                { agente: 'Damiano', totale: '1600.00', media: '800.00' },
                            ],
                        },
                    },
                ],
            },
        ],
        summaryItems: [
            {
                command: 'FROM → JOIN → WHERE → GROUP BY → Aggregazioni → HAVING → SELECT → ORDER BY → LIMIT',
                effect: 'Ordine reale con cui PostgreSQL esegue sempre una query (SELECT è scritta per 1ª ma eseguita per 7ª).',
            },
            {
                command: 'COUNT(*), COUNT(col), SUM, AVG, MIN, MAX',
                effect: 'Funzioni di aggregazione che sintetizzano un gruppo di righe; solo COUNT(*) include i NULL.',
            },
            {
                command: 'GROUP BY col1, ...',
                effect: 'Smista le righe in bucket distinti. Ogni colonna non aggregata della SELECT deve comparire qui (altrimenti SQLSTATE 42803).',
            },
            {
                command: 'WHERE vs HAVING',
                effect: 'WHERE filtra singole righe PRIMA dei bucket (Step 3); HAVING filtra interi bucket DOPO le aggregazioni (Step 6).',
            },
        ],
        goldenRule:
            'Ricorda sempre la doppia barriera: usa WHERE (Step 3) per scartare righe singole prima del raggruppamento e HAVING (Step 6) per scartare bucket interi dopo COUNT, SUM o AVG; ogni colonna nella SELECT fuori dalle aggregazioni deve stare nel GROUP BY.',
    },
}