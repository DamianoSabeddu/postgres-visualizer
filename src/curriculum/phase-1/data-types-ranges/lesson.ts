import type { LessonContent } from '../../types'

export const lesson: LessonContent = {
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
}
