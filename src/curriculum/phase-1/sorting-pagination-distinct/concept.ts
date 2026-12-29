import type { ConceptConfig } from '../../types'
import { sameSortedStrings, sameExactStrings } from '../../shared/validators'

export const concept: ConceptConfig = {
    id: 'sorting-pagination-distinct',
    phase: 1,
    area: 'Fondamenti',
    title: 'Ordinamento (ORDER BY), Paginazione (LIMIT/OFFSET) e DISTINCT',
    subtitle: 'Ordinare i risultati su più colonne, paginare con LIMIT/OFFSET e rimuovere duplicati con DISTINCT',
    available: true,
    defaultTable: 'catalogo',
    seedSql: `
      CREATE TABLE catalogo (
        id SERIAL PRIMARY KEY,
        prodotto VARCHAR(60) NOT NULL,
        categoria VARCHAR(30) NOT NULL,
        prezzo NUMERIC(10, 2) NOT NULL,
        valutazione NUMERIC(2, 1)
      );
      INSERT INTO catalogo (prodotto, categoria, prezzo, valutazione) VALUES
        ('Cuffie Studio', 'Audio', 149.00, 4.8),
        ('Microfono USB', 'Audio', 89.00, 4.5),
        ('Webcam 4K', 'Video', 129.00, NULL),
        ('Lampada LED', 'Accessori', 39.00, 4.2),
        ('Speaker Mini', 'Audio', 59.00, 4.5),
        ('Trepiede Pro', 'Video', 49.00, 4.9);
    `,
    starterQuery:
        'SELECT prodotto, categoria, prezzo FROM catalogo ORDER BY categoria ASC, prezzo DESC LIMIT 4;',
    summary:
        'ORDER BY ordina le righe in uscita (ASC crescente, DESC decrescente, con NULLS FIRST/LAST per i valori mancanti), LIMIT e OFFSET estraggono una pagina di risultati, mentre DISTINCT elimina le righe duplicate dalla proiezione.',
    challenges: [
        {
            id: 's1',
            prompt: 'Ordina tutti i prodotti per valutazione decrescente, spingendo in fondo i prodotti senza valutazione (NULL).',
            hint: 'SELECT prodotto, valutazione FROM catalogo ORDER BY valutazione DESC NULLS LAST;',
            validate: (ctx) => {
                if (ctx.lastErrorSqlState !== null) return false
                if (!ctx.fields.includes('prodotto') || !ctx.fields.includes('valutazione')) {
                    return false
                }
                if (ctx.rows.length !== 6) return false
                const [r0, r1, r2, r3, r4, r5] = ctx.rows
                if (!r0 || !r1 || !r2 || !r3 || !r4 || !r5) return false
                const midProducts = [String(r2.prodotto), String(r3.prodotto)]
                return (
                    r0.prodotto === 'Trepiede Pro' &&
                    Number(r0.valutazione) === 4.9 &&
                    r1.prodotto === 'Cuffie Studio' &&
                    Number(r1.valutazione) === 4.8 &&
                    sameSortedStrings(midProducts, ['Microfono USB', 'Speaker Mini']) &&
                    Number(r2.valutazione) === 4.5 &&
                    Number(r3.valutazione) === 4.5 &&
                    r4.prodotto === 'Lampada LED' &&
                    Number(r4.valutazione) === 4.2 &&
                    r5.prodotto === 'Webcam 4K' &&
                    r5.valutazione === null
                )
            },
        },
        {
            id: 's2',
            prompt: 'Mostra la seconda pagina di prodotti ordinati dal più costoso al più economico (2 prodotti per pagina).',
            hint: 'SELECT prodotto, prezzo FROM catalogo ORDER BY prezzo DESC LIMIT 2 OFFSET 2;',
            validate: (ctx) => {
                if (ctx.lastErrorSqlState !== null) return false
                if (!ctx.fields.includes('prodotto')) return false
                const products = ctx.rows.map((r) => String(r.prodotto))
                return sameExactStrings(products, ['Microfono USB', 'Speaker Mini'])
            },
        },
        {
            id: 's3',
            prompt: 'Estrai l’elenco delle categorie uniche presenti nel catalogo, ordinate alfabeticamente dalla A alla Z.',
            hint: 'SELECT DISTINCT categoria FROM catalogo ORDER BY categoria ASC;',
            validate: (ctx) => {
                if (ctx.lastErrorSqlState !== null) return false
                if (!sameExactStrings(ctx.fields, ['categoria'])) return false
                const categories = ctx.rows.map((r) => String(r.categoria))
                return sameExactStrings(categories, ['Accessori', 'Audio', 'Video'])
            },
        },
        {
            id: 's4',
            prompt: 'Estrai il prodotto più costoso di ogni categoria (colonne categoria, prodotto e prezzo) usando DISTINCT ON, ordinato per categoria dalla A alla Z.',
            hint: 'SELECT DISTINCT ON (categoria) categoria, prodotto, prezzo FROM catalogo ORDER BY categoria ASC, prezzo DESC;',
            validate: (ctx) => {
                if (ctx.lastErrorSqlState !== null) return false
                if (!/\bdistinct\s+on\b/i.test(ctx.lastSql)) return false
                if (!sameSortedStrings(ctx.fields, ['categoria', 'prodotto', 'prezzo'])) {
                    return false
                }
                if (ctx.rows.length !== 3) return false
                const [r0, r1, r2] = ctx.rows
                if (!r0 || !r1 || !r2) return false
                return (
                    r0.categoria === 'Accessori' &&
                    r0.prodotto === 'Lampada LED' &&
                    Number(r0.prezzo) === 39 &&
                    r1.categoria === 'Audio' &&
                    r1.prodotto === 'Cuffie Studio' &&
                    Number(r1.prezzo) === 149 &&
                    r2.categoria === 'Video' &&
                    r2.prodotto === 'Webcam 4K' &&
                    Number(r2.prezzo) === 129
                )
            },
        },
    ],
}
