import type { LessonContent } from '../../types'

export const lesson: LessonContent = {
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
}
