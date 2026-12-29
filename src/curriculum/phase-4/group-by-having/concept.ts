import type { ConceptConfig } from '../../types'
import {
    rowContainsAllStrings,
    getJoinedTableSet,
    rowMatchesLabelAndNumbers,
    hasGroupByColumnNamed,
} from '../../shared/validators'

export const concept: ConceptConfig = {
    id: 'group-by-having',
    phase: 4,
    area: 'Aggregazioni & Transazioni',
    title: 'GROUP BY, HAVING e Aggregazioni',
    subtitle:
        'COUNT, SUM, AVG, MIN, MAX, raggruppamento in bucket, filtro WHERE vs HAVING e ordine reale di esecuzione SQL',
    available: true,
    visualizerMode: 'groupby',
    defaultTable: 'vendite',
    seedSql: `
      CREATE TABLE agenti (
        id SERIAL PRIMARY KEY,
        nome VARCHAR(60) NOT NULL UNIQUE,
        area VARCHAR(40) NOT NULL
      );
      CREATE TABLE vendite (
        id SERIAL PRIMARY KEY,
        agente_id INT NOT NULL REFERENCES agenti(id),
        categoria VARCHAR(60) NOT NULL,
        importo NUMERIC(10, 2) NOT NULL,
        stato VARCHAR(20) NOT NULL,
        codice_promo VARCHAR(30)
      );

      INSERT INTO agenti (nome, area) VALUES
        ('Damiano', 'Nord'),
        ('Claudia', 'Centro'),
        ('Marco', 'Nord'),
        ('Gabriella', 'Sud');

      INSERT INTO vendite (agente_id, categoria, importo, stato, codice_promo) VALUES
        (1, 'Software', 1200.00, 'completato', 'SPRING10'),
        (2, 'Software', 1800.00, 'completato', NULL),
        (3, 'Software', 900.00, 'completato', 'WELCOME'),
        (4, 'Software', 2500.00, 'annullato', NULL),
        (1, 'Hardware', 400.00, 'completato', NULL),
        (4, 'Hardware', 600.00, 'completato', 'PRO20'),
        (2, 'Servizi', 300.00, 'completato', NULL),
        (3, 'Servizi', 500.00, 'annullato', NULL);
    `,
    starterQuery: `SELECT
  categoria,
  COUNT(*) AS num_vendite,
  SUM(importo) AS totale_vendite
FROM vendite
WHERE stato = 'completato'
GROUP BY categoria
HAVING COUNT(*) >= 2
ORDER BY totale_vendite DESC;`,
    summary:
        'Le funzioni di aggregazione (COUNT, SUM, AVG, MIN, MAX) riassumono più righe in un solo valore; GROUP BY divide le righe in cestini (bucket), WHERE filtra singole righe prima dei bucket mentre HAVING filtra interi bucket dopo le aggregazioni, seguendo sempre l’ordine reale di esecuzione SQL (FROM → JOIN → WHERE → GROUP BY → HAVING → SELECT → ORDER BY → LIMIT).',
    challenges: [
        {
            id: 'g1',
            prompt: 'Raggruppa tutte le righe di vendite per categoria mostrando numero di vendite (COUNT) e totale degli importi (SUM), senza alcun filtro WHERE.',
            hint: 'SELECT categoria, COUNT(*) AS num_vendite, SUM(importo) AS totale FROM vendite GROUP BY categoria;',
            validate: (ctx) => {
                if (ctx.lastErrorSqlState !== null) return false
                const gb = ctx.groupByAnalysis
                if (!gb || gb.hasWhere || gb.hasHaving) return false
                if (!hasGroupByColumnNamed(gb, 'categoria')) return false
                if (ctx.rows.length !== 3) return false
                return (
                    ctx.rows.some((r) => rowMatchesLabelAndNumbers(r, 'Software', [4, 6400])) &&
                    ctx.rows.some((r) => rowMatchesLabelAndNumbers(r, 'Hardware', [2, 1000])) &&
                    ctx.rows.some((r) => rowMatchesLabelAndNumbers(r, 'Servizi', [2, 800]))
                )
            },
        },
        {
            id: 'g2',
            prompt: "Calcola la stessa aggregazione per categoria (COUNT e SUM), ma includendo solo le vendite con stato = 'completato' (WHERE prima di GROUP BY).",
            hint: "SELECT categoria, COUNT(*) AS num_vendite, SUM(importo) AS totale FROM vendite WHERE stato = 'completato' GROUP BY categoria;",
            validate: (ctx) => {
                if (ctx.lastErrorSqlState !== null) return false
                const gb = ctx.groupByAnalysis
                if (!gb || !gb.hasWhere || gb.hasHaving) return false
                if (!hasGroupByColumnNamed(gb, 'categoria')) return false
                if (ctx.rows.length !== 3) return false
                return (
                    ctx.rows.some((r) => rowMatchesLabelAndNumbers(r, 'Software', [3, 3900])) &&
                    ctx.rows.some((r) => rowMatchesLabelAndNumbers(r, 'Hardware', [2, 1000])) &&
                    ctx.rows.some((r) => rowMatchesLabelAndNumbers(r, 'Servizi', [1, 300]))
                )
            },
        },
        {
            id: 'g3',
            prompt: "Sulle sole vendite 'completato', mostra soltanto le categorie che hanno almeno 2 vendite usando WHERE + GROUP BY + HAVING.",
            hint: "SELECT categoria, COUNT(*) AS num_vendite, SUM(importo) AS totale FROM vendite WHERE stato = 'completato' GROUP BY categoria HAVING COUNT(*) >= 2;",
            validate: (ctx) => {
                if (ctx.lastErrorSqlState !== null) return false
                const gb = ctx.groupByAnalysis
                if (!gb || !gb.hasWhere || !gb.hasHaving) return false
                if (!hasGroupByColumnNamed(gb, 'categoria')) return false
                if (ctx.rows.length !== 2) return false
                return (
                    ctx.rows.some((r) => rowContainsAllStrings(r, ['Software'])) &&
                    ctx.rows.some((r) => rowContainsAllStrings(r, ['Hardware'])) &&
                    !ctx.rows.some((r) => rowContainsAllStrings(r, ['Servizi']))
                )
            },
        },
        {
            id: 'g4',
            prompt: "Pipeline completa: unisci vendite e agenti (JOIN), filtra stato = 'completato', raggruppa per nome agente calcolando SUM(importo) e AVG(importo), tieni solo chi ha totale >= 1000 e ordina dal totale più alto al più basso.",
            hint: "SELECT a.nome AS agente, SUM(v.importo) AS totale, AVG(v.importo) AS media FROM vendite v INNER JOIN agenti a ON v.agente_id = a.id WHERE v.stato = 'completato' GROUP BY a.nome HAVING SUM(v.importo) >= 1000 ORDER BY totale DESC;",
            validate: (ctx) => {
                if (ctx.lastErrorSqlState !== null) return false
                const gb = ctx.groupByAnalysis
                if (!gb || !gb.hasJoin || !gb.hasWhere || !gb.hasHaving || !gb.hasOrderBy) {
                    return false
                }
                if (!hasGroupByColumnNamed(gb, 'nome')) return false
                const joined = getJoinedTableSet(ctx.joinAnalysis)
                if (!joined.has('vendite') || !joined.has('agenti')) return false
                if (ctx.rows.length !== 2) return false
                const [first, second] = ctx.rows
                if (!first || !second) return false
                return (
                    rowMatchesLabelAndNumbers(first, 'Claudia', [2100, 1050]) &&
                    rowMatchesLabelAndNumbers(second, 'Damiano', [1600, 800])
                )
            },
        },
    ],
}
