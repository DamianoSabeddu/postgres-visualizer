import type { LessonContent } from '../../types'

export const lesson: LessonContent = {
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
                    caption: 'La tabella utenti contiene 4 righe (tuple): una per ogni utente registrato.',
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
                            { id: '1', status: 'matched', cells: { id: '1', nome: 'Damiano', ruolo: 'Admin', attivo: 'true' } },
                            { id: '2', status: 'matched', cells: { id: '2', nome: 'Mario', ruolo: 'User', attivo: 'true' } },
                            { id: '3', status: 'matched', cells: { id: '3', nome: 'Luigi', ruolo: 'User', attivo: 'false' } },
                            { id: '4', status: 'matched', cells: { id: '4', nome: 'Claudia', ruolo: 'Editor', attivo: 'true' } },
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
                            { id: '1', status: 'dimmed', cells: { id: '1', nome: 'Damiano', ruolo: 'Admin', attivo: 'true' } },
                            { id: '2', status: 'matched', cells: { id: '2', nome: 'Mario', ruolo: 'User', attivo: 'true' } },
                            { id: '3', status: 'matched', cells: { id: '3', nome: 'Luigi', ruolo: 'User', attivo: 'false' } },
                            { id: '4', status: 'dimmed', cells: { id: '4', nome: 'Claudia', ruolo: 'Editor', attivo: 'true' } },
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
                            { id: '1', status: 'dimmed', cells: { id: '1', nome: 'Damiano', ruolo: 'Admin', attivo: 'true' } },
                            { id: '2', status: 'matched', cells: { id: '2', nome: 'Mario', ruolo: 'User', attivo: 'true' } },
                            { id: '3', status: 'dimmed', cells: { id: '3', nome: 'Luigi', ruolo: 'User', attivo: 'false' } },
                            { id: '4', status: 'dimmed', cells: { id: '4', nome: 'Claudia', ruolo: 'Editor', attivo: 'true' } },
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
                            { id: '1', status: 'matched', cells: { id: '1', nome: 'Damiano', ruolo: 'Admin', attivo: 'true' } },
                            { id: '2', status: 'matched', cells: { id: '2', nome: 'Mario', ruolo: 'User', attivo: 'true' } },
                            { id: '3', status: 'dimmed', cells: { id: '3', nome: 'Luigi', ruolo: 'User', attivo: 'false' } },
                            { id: '4', status: 'matched', cells: { id: '4', nome: 'Claudia', ruolo: 'Editor', attivo: 'true' } },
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
                            { id: '1', status: 'matched', cells: { id: '1', nome: 'Damiano', ruolo: 'Admin', attivo: 'true' } },
                            { id: '2', status: 'matched', cells: { id: '2', nome: 'Mario', ruolo: 'User', attivo: 'true' } },
                            { id: '3', status: 'dimmed', cells: { id: '3', nome: 'Luigi', ruolo: 'User', attivo: 'false' } },
                            { id: '4', status: 'matched', cells: { id: '4', nome: 'Claudia', ruolo: 'Editor', attivo: 'true' } },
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
}
