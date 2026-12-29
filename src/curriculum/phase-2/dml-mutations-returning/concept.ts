import type { ConceptConfig } from '../../types'
import { sameSortedStrings } from '../../shared/validators'

export const concept: ConceptConfig = {
    id: 'dml-mutations-returning',
    phase: 2,
    area: 'Struttura (DDL) & Dati (DML)',
    title: 'Dati (DML): INSERT, UPDATE, DELETE e RETURNING',
    subtitle: 'Diff visivo delle modifiche, versioni delle righe (MVCC e ctid) e inserisci-o-aggiorna (Upsert con ON CONFLICT)',
    available: true,
    defaultTable: 'magazzino',
    seedSql: `
      CREATE TABLE magazzino (
        id SERIAL PRIMARY KEY,
        sku VARCHAR(20) UNIQUE NOT NULL,
        prodotto VARCHAR(60) NOT NULL,
        quantita INT NOT NULL CHECK (quantita >= 0),
        prezzo NUMERIC(10, 2) NOT NULL CHECK (prezzo > 0)
      );
      INSERT INTO magazzino (sku, prodotto, quantita, prezzo) VALUES
        ('KEY-01', 'Tastiera Meccanica', 12, 129.00),
        ('MON-27', 'Monitor 27" 4K', 5, 349.00),
        ('MOU-02', 'Mouse Ergonomico', 20, 59.50),
        ('USB-C9', 'Hub USB-C 9-in-1', 0, 39.90);
    `,
    starterQuery: `UPDATE magazzino
SET quantita = quantita + 10, prezzo = 119.00
WHERE sku = 'KEY-01'
RETURNING id, sku, quantita, prezzo;`,
    summary:
        'I comandi sui Dati — chiamati DML (Data Manipulation Language) — inseriscono, modificano ed eliminano le righe. In PostgreSQL, grazie al meccanismo MVCC (controllo della concorrenza multi-versione), un UPDATE crea una nuova versione fisica della riga spostandone il ctid (l’indirizzo fisico (pagina, posizione) sul disco); RETURNING restituisce subito le righe modificate e ON CONFLICT permette di eseguire un Upsert (UPDATE + INSERT in un solo comando).',
    challenges: [
        {
            id: 'dml1',
            prompt: 'Elimina i prodotti esauriti (quantita = 0) restituendo sku e prodotto eliminati.',
            hint: 'DELETE FROM magazzino WHERE quantita = 0 RETURNING sku, prodotto;',
            validate: (ctx) => {
                if (ctx.lastErrorSqlState !== null) return false
                if (!/\bdelete\b/i.test(ctx.lastSql)) return false
                if (!sameSortedStrings(ctx.fields, ['sku', 'prodotto'])) return false
                return ctx.rows.some(
                    (r) => r.sku === 'USB-C9' && r.prodotto === 'Hub USB-C 9-in-1'
                )
            },
        },
        {
            id: 'dml2',
            prompt: "Esegui un Upsert (INSERT che diventa UPDATE in caso di conflitto) su 'MON-27' che somma 3 unità alla quantità e aggiorna il prezzo a 329.00 se lo SKU esiste già.",
            hint: "INSERT INTO magazzino (sku, prodotto, quantita, prezzo) VALUES ('MON-27', 'Monitor 27\" 4K', 3, 329.00) ON CONFLICT (sku) DO UPDATE SET quantita = magazzino.quantita + EXCLUDED.quantita, prezzo = EXCLUDED.prezzo RETURNING *;",
            validate: (ctx) => {
                if (ctx.lastErrorSqlState !== null) return false
                if (
                    !/\bon\s+conflict\b/i.test(ctx.lastSql) ||
                    !/\bdo\s+update\b/i.test(ctx.lastSql)
                ) {
                    return false
                }
                const candidateRows = ctx.rows.length > 0 ? ctx.rows : ctx.sourceRows
                return candidateRows.some(
                    (r) =>
                        r.sku === 'MON-27' &&
                        Number(r.prezzo) === 329 &&
                        Number(r.quantita) >= 8
                )
            },
        },
        {
            id: 'dml3',
            prompt: 'Prova a impostare quantita = -5 su un prodotto e osserva come il vincolo CHECK blocca la modifica.',
            hint: "UPDATE magazzino SET quantita = -5 WHERE sku = 'MOU-02';",
            validate: (ctx) =>
                ctx.lastErrorSqlState === '23514' &&
                /\bupdate\b/i.test(ctx.lastSql) &&
                /\bmagazzino\b/i.test(ctx.lastSql) &&
                /\bquantita\b/i.test(ctx.lastSql),
        },
    ],
}
