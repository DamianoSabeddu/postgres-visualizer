import type { LessonContent } from '../../types'

export const lesson: LessonContent = {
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
                        note: 'Nota: ctid (pagina, riga) è l’indirizzo fisico interno di PostgreSQL su disco: non è una colonna della tabella, ma ci permette di vedere quando Postgres crea una nuova versione della riga.',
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
                        note: 'Nota: ctid (pagina, riga) è l’indirizzo fisico interno di PostgreSQL su disco: non è una colonna della tabella, ma ci permette di vedere quando Postgres crea una nuova versione della riga.',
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
}
