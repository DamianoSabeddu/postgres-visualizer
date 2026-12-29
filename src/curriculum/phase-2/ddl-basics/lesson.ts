import type { LessonContent } from '../../types'

export const lesson: LessonContent = {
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
}
