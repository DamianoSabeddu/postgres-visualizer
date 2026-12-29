import type { LessonContent } from '../../types'

export const lesson: LessonContent = {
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
}
