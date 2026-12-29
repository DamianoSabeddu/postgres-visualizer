import type { ConceptConfig } from '../../types'
import { sameSortedStrings, sameExactStrings } from '../../shared/validators'

export const concept: ConceptConfig = {
    id: 'foreign-keys-cascade',
    phase: 3,
    area: 'Relazioni',
    title: 'Chiavi Estere (FOREIGN KEY) e azioni ON DELETE',
    subtitle: 'Normalizzazione, relazioni 1:N e M:N, REFERENCES e confronto tra RESTRICT, CASCADE e SET NULL',
    available: true,
    visualizerMode: 'relations',
    defaultTable: 'dipartimenti',
    seedSql: `
      CREATE TABLE dipartimenti (
        id SERIAL PRIMARY KEY,
        nome VARCHAR(60) NOT NULL UNIQUE
      );
      CREATE TABLE budget (
        id SERIAL PRIMARY KEY,
        importo NUMERIC(10, 2) NOT NULL,
        dipartimento_id INT NOT NULL REFERENCES dipartimenti(id) ON DELETE RESTRICT
      );
      CREATE TABLE progetti (
        id SERIAL PRIMARY KEY,
        titolo VARCHAR(80) NOT NULL,
        dipartimento_id INT NOT NULL REFERENCES dipartimenti(id) ON DELETE CASCADE
      );
      CREATE TABLE dipendenti (
        id SERIAL PRIMARY KEY,
        nome VARCHAR(60) NOT NULL,
        dipartimento_id INT REFERENCES dipartimenti(id) ON DELETE SET NULL
      );

      INSERT INTO dipartimenti (nome) VALUES
        ('Ingegneria'),
        ('Design'),
        ('Marketing');

      INSERT INTO budget (importo, dipartimento_id) VALUES
        (50000.00, 1);

      INSERT INTO progetti (titolo, dipartimento_id) VALUES
        ('Motore SQL', 1),
        ('App Mobile', 1),
        ('Nuovo Logo', 2),
        ('Campagna Web', 3);

      INSERT INTO dipendenti (nome, dipartimento_id) VALUES
        ('Damiano', 1),
        ('Claudia', 1),
        ('Marco', 2),
        ('Gabriella', 3);
    `,
    starterQuery: 'SELECT * FROM dipartimenti;',
    summary:
        'Una Chiave Esterna (FOREIGN KEY, abbreviata FK) collega una riga figlia alla Chiave Primaria di una tabella padre garantendo l’Integrità Referenziale: PostgreSQL impedisce collegamenti a id inesistenti (SQLSTATE 23503) e applica le azioni ON DELETE (RESTRICT, CASCADE, SET NULL, SET DEFAULT) quando viene eliminata una riga padre.',
    challenges: [
        {
            id: 'fk1',
            prompt: 'Prova a eliminare il dipartimento "Ingegneria" (id = 1) e osserva il blocco ON DELETE RESTRICT dalla tabella budget.',
            hint: 'DELETE FROM dipartimenti WHERE id = 1;',
            validate: (ctx) => {
                if (
                    ctx.lastErrorSqlState !== '23503' &&
                    ctx.lastErrorSqlState !== '23001'
                ) {
                    return false
                }
                if (!/\bdelete\b/i.test(ctx.lastSql)) return false
                const dipartimenti = ctx.tablesData?.dipartimenti?.rows ?? []
                return dipartimenti.some((r) => String(r.nome) === 'Ingegneria')
            },
        },
        {
            id: 'fk2',
            prompt: 'Elimina il dipartimento "Design" (id = 2) per vedere insieme ON DELETE CASCADE su progetti e ON DELETE SET NULL su dipendenti.',
            hint: 'DELETE FROM dipartimenti WHERE id = 2;',
            validate: (ctx) => {
                if (ctx.lastErrorSqlState !== null) return false
                const dipartimenti = ctx.tablesData?.dipartimenti?.rows ?? []
                const progetti = ctx.tablesData?.progetti?.rows ?? []
                const dipendenti = ctx.tablesData?.dipendenti?.rows ?? []

                const designStillExists = dipartimenti.some(
                    (r) => String(r.nome) === 'Design'
                )
                const nuovoLogoStillExists = progetti.some(
                    (r) => String(r.titolo) === 'Nuovo Logo'
                )
                const marcoDetached = dipendenti.some(
                    (r) =>
                        String(r.nome) === 'Marco' &&
                        (r.dipartimento_id === null || r.dipartimento_id === undefined)
                )
                return !designStillExists && !nuovoLogoStillExists && marcoDetached
            },
        },
        {
            id: 'fk3',
            prompt: 'Ordine Top-Down: inserisci un nuovo dipartimento "Ricerca" in dipartimenti e poi aggiungi almeno un progetto in progetti collegato al suo id.',
            hint: "Prima esegui: INSERT INTO dipartimenti (nome) VALUES ('Ricerca'); poi inserisci il progetto con il suo id (es. INSERT INTO progetti (titolo, dipartimento_id) VALUES ('Prototipo AI', (SELECT id FROM dipartimenti WHERE nome = 'Ricerca'));).",
            validate: (ctx) => {
                if (ctx.lastErrorSqlState !== null) return false
                const dipartimenti = ctx.tablesData?.dipartimenti?.rows ?? []
                const progetti = ctx.tablesData?.progetti?.rows ?? []
                const ricerca = dipartimenti.find(
                    (r) => String(r.nome).trim().toLowerCase() === 'ricerca'
                )
                if (!ricerca || ricerca.id === null || ricerca.id === undefined) return false
                return progetti.some(
                    (p) =>
                        p.dipartimento_id !== null &&
                        p.dipartimento_id !== undefined &&
                        Number(p.dipartimento_id) === Number(ricerca.id)
                )
            },
        },
        {
            id: 'fk4',
            prompt: 'Relazione Molti-a-Molti (M:N): crea la tabella ponte "assegnazioni" con dipendente_id (REFERENCES dipendenti(id) ON DELETE CASCADE), progetto_id (REFERENCES progetti(id) ON DELETE CASCADE) e chiave primaria o vincolo UNIQUE composto su (dipendente_id, progetto_id).',
            hint: 'CREATE TABLE assegnazioni (dipendente_id INT NOT NULL REFERENCES dipendenti(id) ON DELETE CASCADE, progetto_id INT NOT NULL REFERENCES progetti(id) ON DELETE CASCADE, PRIMARY KEY (dipendente_id, progetto_id));',
            validate: (ctx) => {
                if (ctx.lastErrorSqlState !== null) return false
                const schema = ctx.tablesSchemas?.assegnazioni
                if (!schema) return false

                const fks = (ctx.foreignKeys ?? []).filter(
                    (fk) => fk.sourceTable === 'assegnazioni'
                )
                const hasDipendenteFk = fks.some(
                    (fk) =>
                        sameExactStrings(fk.sourceColumns, ['dipendente_id']) &&
                        fk.targetTable === 'dipendenti' &&
                        sameExactStrings(fk.targetColumns, ['id']) &&
                        fk.onDelete === 'CASCADE'
                )
                const hasProgettoFk = fks.some(
                    (fk) =>
                        sameExactStrings(fk.sourceColumns, ['progetto_id']) &&
                        fk.targetTable === 'progetti' &&
                        sameExactStrings(fk.targetColumns, ['id']) &&
                        fk.onDelete === 'CASCADE'
                )
                const hasCompositeKey = schema.constraints.some(
                    (con) =>
                        (con.type === 'PRIMARY KEY' || con.type === 'UNIQUE') &&
                        sameSortedStrings(con.columns, ['dipendente_id', 'progetto_id'])
                )

                return hasDipendenteFk && hasProgettoFk && hasCompositeKey
            },
        },
    ],
}
