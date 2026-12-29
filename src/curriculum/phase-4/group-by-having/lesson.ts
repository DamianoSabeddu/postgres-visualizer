import type { LessonContent } from '../../types'

export const lesson: LessonContent = {
    conceptId: 'group-by-having',
    phaseLabel: 'Fase 4 · Aggregazioni & Transazioni',
    title: 'GROUP BY, HAVING e Aggregazioni',
    subtitle:
        'Riassumere righe con COUNT, SUM, AVG, MIN e MAX, raggrupparle in cestini con GROUP BY, filtrare i gruppi con HAVING e capire l’ordine reale di esecuzione SQL.',
    concepts: [
        {
            id: 'aggregate-functions',
            label: 'Aggregazioni',
            title: '1. Funzioni di Aggregazione (COUNT, SUM, AVG, MIN, MAX)',
            explanation:
                'Le funzioni di aggregazione scorrono le righe della tabella e le riassumono in un solo numero: COUNT conta, SUM somma, AVG fa la media, MIN trova il minimo e MAX il massimo. Attenzione ai valori NULL (celle vuote): COUNT(*) conta tutte le righe, mentre COUNT(colonna) salta i NULL.',
            anatomyTitle: 'Anatomia di una query con funzioni di aggregazione',
            anatomyLines: [
                {
                    tokens: [
                        {
                            id: 'ag-sel',
                            code: 'SELECT',
                            role: 'Lettura riassuntiva',
                            description: 'Senza GROUP BY, le righe lette vengono compresse in un solo risultato.',
                            color: 'emerald',
                        },
                        {
                            id: 'ag-cnt',
                            code: 'COUNT(*) AS vendite_totali',
                            role: 'Conta ogni riga',
                            description: 'Conta tutte le righe trovate, anche se contengono valori NULL in alcune colonne.',
                            color: 'emerald',
                        },
                        {
                            id: 'ag-max',
                            code: ', MAX(importo) AS importo_max',
                            role: 'Valore massimo',
                            description: 'Trova l’importo più alto (in modo analogo MIN trova il minimo, SUM somma e AVG fa la media).',
                            color: 'amber',
                        },
                        {
                            id: 'ag-promo',
                            code: ', COUNT(codice_promo) AS con_promo',
                            role: 'Salta i NULL',
                            description: 'Conta solo le righe in cui codice_promo contiene un valore vero (non NULL).',
                            color: 'sky',
                        },
                    ],
                },
                {
                    tokens: [
                        {
                            id: 'ag-from',
                            code: 'FROM vendite',
                            role: 'Tabella sorgente',
                            description: 'Legge le vendite registrate nel database.',
                            color: 'slate',
                        },
                        {
                            id: 'ag-where',
                            code: "WHERE stato = 'completato'",
                            role: 'Solo vendite completate',
                            description: 'Consideriamo le 6 vendite completate, escludendo gli ordini annullati.',
                            color: 'purple',
                        },
                    ],
                    suffix: ';',
                },
            ],
            frames: [
                {
                    badge: 'Step 1 · Tabella vendite (6 righe completate)',
                    caption:
                        'Partiamo dalle 6 vendite completate della tabella vendite. Osserva la colonna importo e le celle NULL in codice_promo.',
                    commandSql: "SELECT id, categoria, importo, codice_promo FROM vendite WHERE stato = 'completato';",
                    scene: {
                        kind: 'groupby-motion',
                        mode: 'agg-table',
                        tableName: 'vendite (completate)',
                        rows: [
                            { id: '1', categoria: 'Software', agente: 'Damiano', importo: 1200, importoLabel: '1200.00', codicePromo: 'SPRING10' },
                            { id: '2', categoria: 'Software', agente: 'Claudia', importo: 1800, importoLabel: '1800.00', codicePromo: null },
                            { id: '3', categoria: 'Software', agente: 'Marco', importo: 900, importoLabel: '900.00', codicePromo: 'WELCOME' },
                            { id: '5', categoria: 'Hardware', agente: 'Damiano', importo: 400, importoLabel: '400.00', codicePromo: null },
                            { id: '6', categoria: 'Hardware', agente: 'Gabriella', importo: 600, importoLabel: '600.00', codicePromo: 'PRO20' },
                            { id: '7', categoria: 'Servizi', agente: 'Claudia', importo: 300, importoLabel: '300.00', codicePromo: null },
                        ],
                    },
                },
                {
                    badge: 'Step 2 · COUNT(*) conta riga per riga',
                    caption:
                        'PostgreSQL scorre la tabella una riga alla volta e incrementa il contatore da 1 fino a 6: alla fine restituisce un solo numero.',
                    commandSql: "SELECT COUNT(*) AS vendite_totali FROM vendite WHERE stato = 'completato';",
                    scene: {
                        kind: 'groupby-motion',
                        mode: 'agg-count',
                        tableName: 'vendite (completate)',
                        rows: [
                            { id: '1', categoria: 'Software', agente: 'Damiano', importo: 1200, importoLabel: '1200.00', codicePromo: 'SPRING10' },
                            { id: '2', categoria: 'Software', agente: 'Claudia', importo: 1800, importoLabel: '1800.00', codicePromo: null },
                            { id: '3', categoria: 'Software', agente: 'Marco', importo: 900, importoLabel: '900.00', codicePromo: 'WELCOME' },
                            { id: '5', categoria: 'Hardware', agente: 'Damiano', importo: 400, importoLabel: '400.00', codicePromo: null },
                            { id: '6', categoria: 'Hardware', agente: 'Gabriella', importo: 600, importoLabel: '600.00', codicePromo: 'PRO20' },
                            { id: '7', categoria: 'Servizi', agente: 'Claudia', importo: 300, importoLabel: '300.00', codicePromo: null },
                        ],
                    },
                },
                {
                    badge: 'Step 3 · MAX(importo) aggiorna il massimo dal vivo',
                    caption:
                        'Scorrendo importo, il massimo parte da 1200.00 (#1), sale subito a 1800.00 (#2) e resta imbattuto fino alla fine della tabella.',
                    commandSql: "SELECT MAX(importo) AS importo_max FROM vendite WHERE stato = 'completato';",
                    scene: {
                        kind: 'groupby-motion',
                        mode: 'agg-max',
                        tableName: 'vendite (completate)',
                        rows: [
                            { id: '1', categoria: 'Software', agente: 'Damiano', importo: 1200, importoLabel: '1200.00', codicePromo: 'SPRING10' },
                            { id: '2', categoria: 'Software', agente: 'Claudia', importo: 1800, importoLabel: '1800.00', codicePromo: null },
                            { id: '3', categoria: 'Software', agente: 'Marco', importo: 900, importoLabel: '900.00', codicePromo: 'WELCOME' },
                            { id: '5', categoria: 'Hardware', agente: 'Damiano', importo: 400, importoLabel: '400.00', codicePromo: null },
                            { id: '6', categoria: 'Hardware', agente: 'Gabriella', importo: 600, importoLabel: '600.00', codicePromo: 'PRO20' },
                            { id: '7', categoria: 'Servizi', agente: 'Claudia', importo: 300, importoLabel: '300.00', codicePromo: null },
                        ],
                    },
                },
                {
                    badge: 'Step 4 · COUNT(*) (6) vs COUNT(codice_promo) (3)',
                    caption:
                        'COUNT(*) conta tutte le 6 righe, mentre COUNT(codice_promo) conta solo i 3 codici presenti e salta automaticamente le 3 celle NULL.',
                    commandSql: "SELECT COUNT(*) AS tutte, COUNT(codice_promo) AS con_promo FROM vendite WHERE stato = 'completato';",
                    scene: {
                        kind: 'groupby-motion',
                        mode: 'agg-null-count',
                        tableName: 'vendite (completate)',
                        rows: [
                            { id: '1', categoria: 'Software', agente: 'Damiano', importo: 1200, importoLabel: '1200.00', codicePromo: 'SPRING10' },
                            { id: '2', categoria: 'Software', agente: 'Claudia', importo: 1800, importoLabel: '1800.00', codicePromo: null },
                            { id: '3', categoria: 'Software', agente: 'Marco', importo: 900, importoLabel: '900.00', codicePromo: 'WELCOME' },
                            { id: '5', categoria: 'Hardware', agente: 'Damiano', importo: 400, importoLabel: '400.00', codicePromo: null },
                            { id: '6', categoria: 'Hardware', agente: 'Gabriella', importo: 600, importoLabel: '600.00', codicePromo: 'PRO20' },
                            { id: '7', categoria: 'Servizi', agente: 'Claudia', importo: 300, importoLabel: '300.00', codicePromo: null },
                        ],
                        note: 'Nota: anche SUM, AVG, MIN e MAX ignorano sempre i valori NULL.',
                    },
                },
            ],
        },
        {
            id: 'group-by-buckets',
            label: 'GROUP BY',
            title: '2. GROUP BY — Raggruppare le righe in contenitori (Bucket)',
            explanation:
                'Con GROUP BY le righe si staccano dalla tabella unica e vengono smistate in contenitori separati (bucket), uno per ogni categoria. Poi PostgreSQL calcola COUNT e SUM dentro ciascun contenitore.',
            anatomyTitle: 'Anatomia di un raggruppamento con GROUP BY',
            anatomyLines: [
                {
                    tokens: [
                        { id: 'gb-sel', code: 'SELECT', role: 'Risultato per gruppo', description: 'Restituisce 1 sola riga riassuntiva per ogni bucket creato.', color: 'emerald' },
                        { id: 'gb-key', code: 'categoria', role: 'Chiave del bucket', description: 'Compare anche nel GROUP BY, così PostgreSQL conosce l’unico valore del gruppo.', color: 'amber' },
                        { id: 'gb-aggs', code: ', COUNT(*) AS num_vendite, SUM(importo) AS totale', role: 'Calcoli per gruppo', description: 'Calcolati separatamente dentro Software, Hardware e Servizi.', color: 'sky' },
                    ],
                },
                {
                    tokens: [
                        { id: 'gb-from', code: "FROM vendite WHERE stato = 'completato'", role: 'Righe valide', description: 'Parte dalle 6 vendite completate.', color: 'slate' },
                        { id: 'gb-clause', code: 'GROUP BY categoria', role: 'Smista nei bucket', description: 'Divide le righe in 3 contenitori: Software, Hardware e Servizi.', color: 'emerald' },
                    ],
                    suffix: ';',
                },
            ],
            frames: [
                {
                    badge: 'Step 1 · Tabella sorgente unica',
                    caption:
                        'Le 6 vendite completate sono ancora in un’unica tabella: ogni riga porta l’etichetta della propria categoria (Software, Hardware o Servizi).',
                    commandSql: "SELECT id, categoria, importo FROM vendite WHERE stato = 'completato';",
                    scene: {
                        kind: 'groupby-motion',
                        mode: 'groupby-source',
                        tableName: 'vendite (completate)',
                        rows: [
                            { id: '1', categoria: 'Software', agente: 'Damiano', importo: 1200, importoLabel: '1200.00', codicePromo: 'SPRING10' },
                            { id: '2', categoria: 'Software', agente: 'Claudia', importo: 1800, importoLabel: '1800.00', codicePromo: null },
                            { id: '3', categoria: 'Software', agente: 'Marco', importo: 900, importoLabel: '900.00', codicePromo: 'WELCOME' },
                            { id: '5', categoria: 'Hardware', agente: 'Damiano', importo: 400, importoLabel: '400.00', codicePromo: null },
                            { id: '6', categoria: 'Hardware', agente: 'Gabriella', importo: 600, importoLabel: '600.00', codicePromo: 'PRO20' },
                            { id: '7', categoria: 'Servizi', agente: 'Claudia', importo: 300, importoLabel: '300.00', codicePromo: null },
                        ],
                        buckets: [
                            { id: 'cat-software', categoria: 'Software', rowIds: ['1', '2', '3'], count: 3, sum: 3900, sumLabel: '3900.00', passesHaving: true, havingReason: '3 >= 2' },
                            { id: 'cat-hardware', categoria: 'Hardware', rowIds: ['5', '6'], count: 2, sum: 1000, sumLabel: '1000.00', passesHaving: true, havingReason: '2 >= 2' },
                            { id: 'cat-servizi', categoria: 'Servizi', rowIds: ['7'], count: 1, sum: 300, sumLabel: '300.00', passesHaving: false, havingReason: '1 < 2' },
                        ],
                    },
                },
                {
                    badge: 'Step 2 · GROUP BY categoria sposta le righe nei 3 bucket',
                    caption:
                        'Ogni riga si stacca dalla tabella e raggiunge il proprio bucket: 3 righe in Software, 2 in Hardware e 1 in Servizi.',
                    commandSql:
                        "SELECT categoria, COUNT(*) AS num_vendite, SUM(importo) AS totale FROM vendite WHERE stato = 'completato' GROUP BY categoria;",
                    scene: {
                        kind: 'groupby-motion',
                        mode: 'groupby-split',
                        tableName: 'vendite (completate)',
                        rows: [
                            { id: '1', categoria: 'Software', agente: 'Damiano', importo: 1200, importoLabel: '1200.00', codicePromo: 'SPRING10' },
                            { id: '2', categoria: 'Software', agente: 'Claudia', importo: 1800, importoLabel: '1800.00', codicePromo: null },
                            { id: '3', categoria: 'Software', agente: 'Marco', importo: 900, importoLabel: '900.00', codicePromo: 'WELCOME' },
                            { id: '5', categoria: 'Hardware', agente: 'Damiano', importo: 400, importoLabel: '400.00', codicePromo: null },
                            { id: '6', categoria: 'Hardware', agente: 'Gabriella', importo: 600, importoLabel: '600.00', codicePromo: 'PRO20' },
                            { id: '7', categoria: 'Servizi', agente: 'Claudia', importo: 300, importoLabel: '300.00', codicePromo: null },
                        ],
                        buckets: [
                            { id: 'cat-software', categoria: 'Software', rowIds: ['1', '2', '3'], count: 3, sum: 3900, sumLabel: '3900.00', passesHaving: true, havingReason: '3 >= 2' },
                            { id: 'cat-hardware', categoria: 'Hardware', rowIds: ['5', '6'], count: 2, sum: 1000, sumLabel: '1000.00', passesHaving: true, havingReason: '2 >= 2' },
                            { id: 'cat-servizi', categoria: 'Servizi', rowIds: ['7'], count: 1, sum: 300, sumLabel: '300.00', passesHaving: false, havingReason: '1 < 2' },
                        ],
                    },
                },
                {
                    badge: 'Step 3 · Calcolo di COUNT e SUM su ogni gruppo',
                    caption:
                        'Sui 3 bucket già pronti, PostgreSQL calcola COUNT(*) e SUM(importo) uno per gruppo, trasformando ogni bucket in 1 riga finale.',
                    commandSql:
                        "SELECT categoria, COUNT(*) AS num_vendite, SUM(importo) AS totale FROM vendite WHERE stato = 'completato' GROUP BY categoria;",
                    scene: {
                        kind: 'groupby-motion',
                        mode: 'groupby-calc',
                        tableName: 'vendite (completate)',
                        rows: [
                            { id: '1', categoria: 'Software', agente: 'Damiano', importo: 1200, importoLabel: '1200.00', codicePromo: 'SPRING10' },
                            { id: '2', categoria: 'Software', agente: 'Claudia', importo: 1800, importoLabel: '1800.00', codicePromo: null },
                            { id: '3', categoria: 'Software', agente: 'Marco', importo: 900, importoLabel: '900.00', codicePromo: 'WELCOME' },
                            { id: '5', categoria: 'Hardware', agente: 'Damiano', importo: 400, importoLabel: '400.00', codicePromo: null },
                            { id: '6', categoria: 'Hardware', agente: 'Gabriella', importo: 600, importoLabel: '600.00', codicePromo: 'PRO20' },
                            { id: '7', categoria: 'Servizi', agente: 'Claudia', importo: 300, importoLabel: '300.00', codicePromo: null },
                        ],
                        buckets: [
                            { id: 'cat-software', categoria: 'Software', rowIds: ['1', '2', '3'], count: 3, sum: 3900, sumLabel: '3900.00', passesHaving: true, havingReason: '3 >= 2' },
                            { id: 'cat-hardware', categoria: 'Hardware', rowIds: ['5', '6'], count: 2, sum: 1000, sumLabel: '1000.00', passesHaving: true, havingReason: '2 >= 2' },
                            { id: 'cat-servizi', categoria: 'Servizi', rowIds: ['7'], count: 1, sum: 300, sumLabel: '300.00', passesHaving: false, havingReason: '1 < 2' },
                        ],
                        note: 'Regola d’oro (SQLSTATE 42803): ogni colonna nella SELECT deve stare nel GROUP BY oppure dentro un’aggregazione (COUNT, SUM, AVG, MIN, MAX), altrimenti PostgreSQL non saprebbe quale valore stampare tra più righe dello stesso bucket.',
                    },
                },
            ],
        },
        {
            id: 'where-vs-having',
            label: 'HAVING',
            title: '3. HAVING — Filtrare i gruppi dopo GROUP BY (e confronto con WHERE)',
            explanation:
                'WHERE filtra le singole righe PRIMA di creare i bucket (ad esempio scarta le vendite annullate). HAVING invece entra in azione DOPO GROUP BY e filtra interi bucket guardando il risultato di COUNT, SUM o AVG.',
            anatomyTitle: 'Anatomia del doppio filtro WHERE (prima) + HAVING (dopo)',
            anatomyLines: [
                {
                    tokens: [
                        { id: 'hv-sel', code: 'SELECT categoria, COUNT(*) AS num_vendite, SUM(importo) AS totale', role: 'Colonne finali', description: 'Mostra solo le categorie che superano il cancello HAVING.', color: 'amber' },
                    ],
                },
                {
                    tokens: [
                        { id: 'hv-from', code: 'FROM vendite', role: 'Sorgente', description: 'Parte dalle 8 vendite totali.', color: 'slate' },
                        { id: 'hv-where', code: "WHERE stato = 'completato'", role: 'Filtro PRIMA dei bucket', description: 'Scarta subito le 2 vendite annullate, prima di formare i gruppi.', color: 'rose' },
                    ],
                },
                {
                    tokens: [
                        { id: 'hv-gb', code: 'GROUP BY categoria', role: 'Crea i 3 bucket', description: 'Raggruppa le 6 vendite rimaste in Software (3), Hardware (2) e Servizi (1).', color: 'emerald' },
                        { id: 'hv-hav', code: 'HAVING COUNT(*) >= 2', role: 'Cancello DOPO i bucket', description: 'Controlla ogni gruppo: promuove Software e Hardware, scarta Servizi.', color: 'purple' },
                    ],
                    suffix: ';',
                },
            ],
            frames: [
                {
                    badge: 'Step 1 · I 3 bucket davanti al cancello HAVING',
                    caption:
                        "WHERE stato = 'completato' ha già scartato le 2 vendite annullate. Ora i 3 bucket (Software: 3, Hardware: 2, Servizi: 1) arrivano al cancello HAVING COUNT(*) >= 2.",
                    commandSql:
                        "SELECT categoria, COUNT(*) AS num_vendite, SUM(importo) AS totale FROM vendite WHERE stato = 'completato' GROUP BY categoria HAVING COUNT(*) >= 2;",
                    scene: {
                        kind: 'groupby-motion',
                        mode: 'having-ready',
                        tableName: 'vendite (completate)',
                        whereReminder: "Prima dei bucket: WHERE stato = 'completato' ha già scartato le 2 righe 'annullato' (da 8 a 6 righe).",
                        havingExpression: 'HAVING COUNT(*) >= 2',
                        rows: [
                            { id: '1', categoria: 'Software', agente: 'Damiano', importo: 1200, importoLabel: '1200.00', codicePromo: 'SPRING10' },
                            { id: '2', categoria: 'Software', agente: 'Claudia', importo: 1800, importoLabel: '1800.00', codicePromo: null },
                            { id: '3', categoria: 'Software', agente: 'Marco', importo: 900, importoLabel: '900.00', codicePromo: 'WELCOME' },
                            { id: '5', categoria: 'Hardware', agente: 'Damiano', importo: 400, importoLabel: '400.00', codicePromo: null },
                            { id: '6', categoria: 'Hardware', agente: 'Gabriella', importo: 600, importoLabel: '600.00', codicePromo: 'PRO20' },
                            { id: '7', categoria: 'Servizi', agente: 'Claudia', importo: 300, importoLabel: '300.00', codicePromo: null },
                        ],
                        buckets: [
                            { id: 'cat-software', categoria: 'Software', rowIds: ['1', '2', '3'], count: 3, sum: 3900, sumLabel: '3900.00', passesHaving: true, havingReason: '3 >= 2' },
                            { id: 'cat-hardware', categoria: 'Hardware', rowIds: ['5', '6'], count: 2, sum: 1000, sumLabel: '1000.00', passesHaving: true, havingReason: '2 >= 2' },
                            { id: 'cat-servizi', categoria: 'Servizi', rowIds: ['7'], count: 1, sum: 300, sumLabel: '300.00', passesHaving: false, havingReason: '1 < 2' },
                        ],
                    },
                },
                {
                    badge: 'Step 2 · Valutazione HAVING un bucket alla volta',
                    caption:
                        'HAVING controlla un gruppo alla volta: Software (3 >= 2) e Hardware (2 >= 2) passano il cancello, mentre Servizi (1 < 2) viene bloccato e scartato.',
                    commandSql:
                        "SELECT categoria, COUNT(*) AS num_vendite, SUM(importo) AS totale FROM vendite WHERE stato = 'completato' GROUP BY categoria HAVING COUNT(*) >= 2;",
                    scene: {
                        kind: 'groupby-motion',
                        mode: 'having-gate',
                        tableName: 'vendite (completate)',
                        whereReminder: "WHERE ha filtrato le singole righe prima; ora HAVING filtra interi gruppi dopo COUNT(*).",
                        havingExpression: 'HAVING COUNT(*) >= 2',
                        rows: [
                            { id: '1', categoria: 'Software', agente: 'Damiano', importo: 1200, importoLabel: '1200.00', codicePromo: 'SPRING10' },
                            { id: '2', categoria: 'Software', agente: 'Claudia', importo: 1800, importoLabel: '1800.00', codicePromo: null },
                            { id: '3', categoria: 'Software', agente: 'Marco', importo: 900, importoLabel: '900.00', codicePromo: 'WELCOME' },
                            { id: '5', categoria: 'Hardware', agente: 'Damiano', importo: 400, importoLabel: '400.00', codicePromo: null },
                            { id: '6', categoria: 'Hardware', agente: 'Gabriella', importo: 600, importoLabel: '600.00', codicePromo: 'PRO20' },
                            { id: '7', categoria: 'Servizi', agente: 'Claudia', importo: 300, importoLabel: '300.00', codicePromo: null },
                        ],
                        buckets: [
                            { id: 'cat-software', categoria: 'Software', rowIds: ['1', '2', '3'], count: 3, sum: 3900, sumLabel: '3900.00', passesHaving: true, havingReason: '3 >= 2' },
                            { id: 'cat-hardware', categoria: 'Hardware', rowIds: ['5', '6'], count: 2, sum: 1000, sumLabel: '1000.00', passesHaving: true, havingReason: '2 >= 2' },
                            { id: 'cat-servizi', categoria: 'Servizi', rowIds: ['7'], count: 1, sum: 300, sumLabel: '300.00', passesHaving: false, havingReason: '1 < 2' },
                        ],
                    },
                },
                {
                    badge: 'Step 3 · Risultato finale (solo i gruppi ammessi)',
                    caption:
                        'Nella tabella restituita da PostgreSQL entrano solo Software e Hardware: Servizi resta escluso dal cancello HAVING.',
                    commandSql:
                        "SELECT categoria, COUNT(*) AS num_vendite, SUM(importo) AS totale FROM vendite WHERE stato = 'completato' GROUP BY categoria HAVING COUNT(*) >= 2;",
                    scene: {
                        kind: 'groupby-motion',
                        mode: 'having-result',
                        tableName: 'vendite (completate)',
                        havingExpression: 'HAVING COUNT(*) >= 2',
                        rows: [
                            { id: '1', categoria: 'Software', agente: 'Damiano', importo: 1200, importoLabel: '1200.00', codicePromo: 'SPRING10' },
                            { id: '2', categoria: 'Software', agente: 'Claudia', importo: 1800, importoLabel: '1800.00', codicePromo: null },
                            { id: '3', categoria: 'Software', agente: 'Marco', importo: 900, importoLabel: '900.00', codicePromo: 'WELCOME' },
                            { id: '5', categoria: 'Hardware', agente: 'Damiano', importo: 400, importoLabel: '400.00', codicePromo: null },
                            { id: '6', categoria: 'Hardware', agente: 'Gabriella', importo: 600, importoLabel: '600.00', codicePromo: 'PRO20' },
                            { id: '7', categoria: 'Servizi', agente: 'Claudia', importo: 300, importoLabel: '300.00', codicePromo: null },
                        ],
                        buckets: [
                            { id: 'cat-software', categoria: 'Software', rowIds: ['1', '2', '3'], count: 3, sum: 3900, sumLabel: '3900.00', passesHaving: true, havingReason: '3 >= 2' },
                            { id: 'cat-hardware', categoria: 'Hardware', rowIds: ['5', '6'], count: 2, sum: 1000, sumLabel: '1000.00', passesHaving: true, havingReason: '2 >= 2' },
                            { id: 'cat-servizi', categoria: 'Servizi', rowIds: ['7'], count: 1, sum: 300, sumLabel: '300.00', passesHaving: false, havingReason: '1 < 2' },
                        ],
                        note: 'Nota: non scrivere mai COUNT(*) o SUM(...) dentro WHERE — usa sempre HAVING per condizioni sui gruppi.',
                    },
                },
            ],
        },
        {
            id: 'sql-execution-order',
            label: 'Ordine SQL',
            title: '4. L’Ordine Reale di Esecuzione (Sintesi finale)',
            explanation:
                'Ora che conosci tutte le clausole, ecco il quadro completo: anche se scriviamo SELECT in cima, PostgreSQL esegue sempre nell’ordine FROM → JOIN → WHERE → GROUP BY → HAVING → SELECT → ORDER BY → LIMIT. Ecco perché un alias (nome temporaneo creato con AS nella SELECT) funziona in ORDER BY ma non in WHERE.',
            anatomyTitle: 'Tutte le clausole insieme: ordine di scrittura vs ordine reale',
            anatomyLines: [
                {
                    tokens: [
                        {
                            id: 'eo-sel',
                            code: 'SELECT a.nome AS agente, SUM(v.importo) AS totale',
                            role: 'Scritta per 1ª → Eseguita allo Step 6',
                            description: 'Calcola le colonne finali e crea gli alias AS (come "totale") solo dopo GROUP BY e HAVING.',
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
                            description: 'Punto di partenza: apre la tabella vendite.',
                            color: 'emerald',
                        },
                        {
                            id: 'eo-join',
                            code: 'INNER JOIN agenti a ON v.agente_id = a.id',
                            role: 'Scritta per 3ª → Eseguita allo Step 2',
                            description: 'Collega ogni vendita al suo agente prima del filtro WHERE.',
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
                            description: 'Scarta singole righe prima dei bucket. Non vede ancora l’alias "totale".',
                            color: 'rose',
                        },
                    ],
                },
                {
                    tokens: [
                        {
                            id: 'eo-gb',
                            code: 'GROUP BY a.nome',
                            role: 'Scritta per 5ª → Eseguita allo Step 4',
                            description: 'Raggruppa per agente e calcola le aggregazioni su ogni bucket.',
                            color: 'emerald',
                        },
                        {
                            id: 'eo-hav',
                            code: 'HAVING SUM(v.importo) >= 1000',
                            role: 'Scritta per 6ª → Eseguita allo Step 5',
                            description: 'Tiene solo i bucket con totale >= 1000.',
                            color: 'purple',
                        },
                    ],
                },
                {
                    tokens: [
                        {
                            id: 'eo-ob',
                            code: 'ORDER BY totale DESC',
                            role: 'Scritta per 7ª → Eseguita allo Step 7',
                            description: 'Gira DOPO la SELECT: per questo riconosce subito l’alias "totale".',
                            color: 'sky',
                        },
                        {
                            id: 'eo-lim',
                            code: 'LIMIT 5',
                            role: 'Scritta per 8ª → Eseguita allo Step 8',
                            description: 'Restituisce solo le prime 5 righe del risultato ordinato.',
                            color: 'slate',
                        },
                    ],
                    suffix: ';',
                },
            ],
            frames: [
                {
                    badge: 'Step 1 · Come la scrivi vs Come la esegue PostgreSQL',
                    caption:
                        'A sinistra la query nell’ordine in cui la scrivi; a destra la sequenza reale da 1 a 8 eseguita da PostgreSQL. Nota il salto chiave di SELECT (scritta per 1ª, eseguita per 6ª).',
                    scene: {
                        kind: 'groupby-motion',
                        mode: 'order-compare',
                        tableName: 'vendite',
                        rows: [],
                        orderClauses: [
                            {
                                execStep: 1,
                                writtenOrder: 2,
                                clause: 'FROM',
                                sqlLine: 'FROM vendite v',
                                microDesc: 'apre la tabella iniziale',
                                accent: 'emerald',
                            },
                            {
                                execStep: 2,
                                writtenOrder: 3,
                                clause: 'JOIN',
                                sqlLine: 'INNER JOIN agenti a ON v.agente_id = a.id',
                                microDesc: 'collega le tabelle tra loro',
                                accent: 'sky',
                            },
                            {
                                execStep: 3,
                                writtenOrder: 4,
                                clause: 'WHERE',
                                sqlLine: "WHERE v.stato = 'completato'",
                                microDesc: 'filtra singole righe',
                                accent: 'rose',
                            },
                            {
                                execStep: 4,
                                writtenOrder: 5,
                                clause: 'GROUP BY',
                                sqlLine: 'GROUP BY categoria',
                                microDesc: 'raggruppa nei bucket',
                                accent: 'emerald',
                            },
                            {
                                execStep: 5,
                                writtenOrder: 6,
                                clause: 'HAVING',
                                sqlLine: 'HAVING COUNT(*) >= 2',
                                microDesc: 'filtra gruppi interi',
                                accent: 'purple',
                            },
                            {
                                execStep: 6,
                                writtenOrder: 1,
                                clause: 'SELECT',
                                sqlLine: 'SELECT categoria, SUM(importo) AS totale',
                                microDesc: 'sceglie colonne e alias AS',
                                isKeyJump: true,
                                accent: 'amber',
                            },
                            {
                                execStep: 7,
                                writtenOrder: 7,
                                clause: 'ORDER BY',
                                sqlLine: 'ORDER BY totale DESC',
                                microDesc: 'ordina il risultato finale',
                                accent: 'sky',
                            },
                            {
                                execStep: 8,
                                writtenOrder: 8,
                                clause: 'LIMIT',
                                sqlLine: 'LIMIT 5;',
                                microDesc: 'taglia alle prime N righe',
                                accent: 'slate',
                            },
                        ],
                    },
                },
                {
                    badge: 'Step 2 · Il viaggio dei dati + le 2 regole d’oro',
                    caption:
                        'Segui come si restringono i dati di vendite fase dopo fase: basta ricordare questo flusso per non sbagliare mai tra WHERE, HAVING e alias AS.',
                    scene: {
                        kind: 'groupby-motion',
                        mode: 'order-recap',
                        tableName: 'vendite',
                        rows: [],
                        funnelSteps: [
                            {
                                step: 1,
                                clause: 'FROM vendite',
                                detail: 'tutte le vendite in tabella',
                                countLabel: '8 righe',
                                widthPercent: 100,
                                accent: 'slate',
                            },
                            {
                                step: 2,
                                clause: "WHERE stato = 'completato'",
                                detail: 'scarta le 2 vendite annullate',
                                countLabel: '6 righe',
                                widthPercent: 78,
                                accent: 'rose',
                            },
                            {
                                step: 3,
                                clause: 'GROUP BY categoria',
                                detail: 'Software, Hardware, Servizi',
                                countLabel: '3 gruppi',
                                widthPercent: 58,
                                accent: 'emerald',
                            },
                            {
                                step: 4,
                                clause: 'HAVING COUNT(*) >= 2',
                                detail: 'scarta il gruppo Servizi (1)',
                                countLabel: '2 gruppi',
                                widthPercent: 44,
                                accent: 'purple',
                            },
                            {
                                step: 5,
                                clause: 'SELECT categoria, SUM(importo) AS totale',
                                detail: 'sceglie colonne e crea l’alias totale',
                                countLabel: 'colonne + alias',
                                widthPercent: 44,
                                accent: 'amber',
                            },
                            {
                                step: 6,
                                clause: 'ORDER BY totale DESC / LIMIT',
                                detail: 'ordina i gruppi usando l’alias',
                                countLabel: 'output finale',
                                widthPercent: 38,
                                accent: 'sky',
                            },
                        ],
                        goldenRules: [
                            {
                                id: 'rule-where',
                                title: 'WHERE gira prima di GROUP BY e SELECT',
                                example: 'WHERE COUNT(*) >= 2  ✗   ·   WHERE totale > 1000  ✗',
                                valid: false,
                                explanation:
                                    'In questa fase i gruppi non esistono ancora e gli alias AS non sono stati creati: per filtrare aggregazioni usa HAVING.',
                            },
                            {
                                id: 'rule-orderby',
                                title: 'ORDER BY gira dopo SELECT',
                                example: 'ORDER BY totale DESC  ✓',
                                valid: true,
                                explanation:
                                    'SELECT ha già calcolato le colonne e creato gli alias AS, quindi ORDER BY li riconosce e può ordinare subito per "totale".',
                            },
                        ],
                    },
                },
            ],
        },
    ],
    summaryItems: [
        {
            command: 'COUNT(*), COUNT(col), SUM, AVG, MIN, MAX',
            effect: 'Riassumono molte righe in un solo numero; solo COUNT(*) include le celle NULL.',
        },
        {
            command: 'GROUP BY colonna',
            effect: 'Smista le righe in bucket separati. Ogni colonna non aggregata della SELECT deve comparire qui (altrimenti SQLSTATE 42803).',
        },
        {
            command: 'WHERE vs HAVING',
            effect: 'WHERE filtra singole righe PRIMA dei bucket; HAVING filtra interi bucket DOPO COUNT, SUM o AVG.',
        },
        {
            command: 'FROM → JOIN → WHERE → GROUP BY → HAVING → SELECT → ORDER BY → LIMIT',
            effect: 'Ordine reale di esecuzione in PostgreSQL (ecco perché gli alias SELECT funzionano in ORDER BY ma non in WHERE).',
        },
    ],
    goldenRule:
        'Pensa in 3 passi: filtra le singole righe con WHERE, crea i bucket e calcola le aggregazioni con GROUP BY, poi filtra i bucket finiti con HAVING.',
}
