import type { LessonContent } from '../../types'

export const lesson: LessonContent = {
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
}
