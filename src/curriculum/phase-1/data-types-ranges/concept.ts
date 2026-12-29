import type { ConceptConfig } from '../../types'
import { sameSortedStrings } from '../../shared/validators'

export const concept: ConceptConfig = {
    id: 'data-types-ranges',
    phase: 1,
    area: 'Fondamenti',
    title: 'Filtri Avanzati (BETWEEN, IN, ILIKE e NULL)',
    subtitle: 'Intervalli con BETWEEN, liste con IN, ricerca testo ILIKE e gestione dei NULL',
    available: true,
    defaultTable: 'prodotti',
    seedSql: `
      CREATE TABLE prodotti (
        id SERIAL PRIMARY KEY,
        nome VARCHAR(60) NOT NULL,
        categoria VARCHAR(30) NOT NULL,
        prezzo NUMERIC(10, 2) NOT NULL,
        sconto NUMERIC(5, 2)
      );
      INSERT INTO prodotti (nome, categoria, prezzo, sconto) VALUES
        ('Tastiera Meccanica', 'Hardware', 129.90, 10.00),
        ('Monitor 27" 4K', 'Hardware', 349.00, NULL),
        ('Licenza IDE Pro', 'Software', 89.00, 15.00),
        ('Mouse Ergonomico', 'Hardware', 59.50, NULL),
        ('Corso SQL Avanzato', 'Formazione', 45.00, 5.00);
    `,
    starterQuery:
        'SELECT nome, prezzo FROM prodotti WHERE prezzo BETWEEN 50 AND 150 AND sconto IS NOT NULL;',
    summary:
        'In SQL NULL rappresenta un valore sconosciuto: non si confronta mai con = NULL, ma esclusivamente con IS NULL o IS NOT NULL.',
    challenges: [
        {
            id: 'p1',
            prompt: 'Seleziona nome e categoria dei prodotti che non hanno alcuno sconto applicato.',
            hint: 'Filtra con sconto IS NULL.',
            validate: (ctx) => {
                if (ctx.lastErrorSqlState !== null) return false
                if (!sameSortedStrings(ctx.fields, ['nome', 'categoria'])) return false
                const names = ctx.rows.map((r) => String(r.nome))
                return sameSortedStrings(names, ['Monitor 27" 4K', 'Mouse Ergonomico'])
            },
        },
        {
            id: 'p2',
            prompt: "Mostra tutti i prodotti nelle categorie 'Software' o 'Formazione'.",
            hint: "Usa categoria IN ('Software', 'Formazione').",
            validate: (ctx) => {
                if (ctx.lastErrorSqlState !== null) return false
                if (!ctx.fields.includes('nome')) return false
                const names = ctx.rows.map((r) => String(r.nome))
                return sameSortedStrings(names, ['Corso SQL Avanzato', 'Licenza IDE Pro'])
            },
        },
    ],
}
