import type { ConceptConfig } from '../../types'
import {
    rowContainsAllStrings,
    rowHasNullValue,
    getJoinedTableSet,
} from '../../shared/validators'

export const concept: ConceptConfig = {
    id: 'joins-and-fk',
    phase: 3,
    area: 'Relazioni',
    title: 'Unire Dati da più Tabelle (CROSS, INNER, LEFT, RIGHT JOIN)',
    subtitle: 'Prodotto Cartesiano, abbinamento PK/FK riga per riga con archi SVG, righe con NULL e JOIN a catena',
    available: true,
    visualizerMode: 'joins',
    defaultTable: 'dipendenti',
    seedSql: `
      CREATE TABLE sedi (
        id SERIAL PRIMARY KEY,
        citta VARCHAR(60) NOT NULL UNIQUE
      );
      CREATE TABLE dipartimenti (
        id SERIAL PRIMARY KEY,
        nome VARCHAR(60) NOT NULL UNIQUE,
        sede_id INT REFERENCES sedi(id)
      );
      CREATE TABLE dipendenti (
        id SERIAL PRIMARY KEY,
        nome VARCHAR(60) NOT NULL,
        ruolo VARCHAR(60) NOT NULL,
        dipartimento_id INT REFERENCES dipartimenti(id)
      );

      INSERT INTO sedi (citta) VALUES
        ('Milano'),
        ('Roma'),
        ('Cagliari');

      INSERT INTO dipartimenti (nome, sede_id) VALUES
        ('Ingegneria', 1),
        ('Design', 2),
        ('Ricerca', 1);

      INSERT INTO dipendenti (nome, ruolo, dipartimento_id) VALUES
        ('Damiano', 'Backend Dev', 1),
        ('Claudia', 'Tech Lead', 1),
        ('Marco', 'UX Designer', 2),
        ('Gabriella', 'Consulente', NULL);
    `,
    starterQuery: `SELECT
  d.nome AS dipendente,
  d.ruolo,
  dep.nome AS dipartimento
FROM dipendenti d
INNER JOIN dipartimenti dep ON d.dipartimento_id = dep.id;`,
    summary:
        'Una JOIN ricompone i dati separati in più tabelle abbinando le righe secondo una condizione ON (di solito Chiave Esterna = Chiave Primaria): CROSS JOIN combina tutte le coppie (N × M), INNER JOIN tiene solo le coppie abbinate, LEFT e RIGHT JOIN preservano tutte le righe di un lato riempiendo con NULL quelle senza corrispondenza, e le JOIN a catena collegano 3 o più tabelle.',
    challenges: [
        {
            id: 'j1',
            prompt: 'Collega dipendenti e dipartimenti con una INNER JOIN mostrando nome del dipendente e nome del dipartimento. Osserva che Gabriella (senza reparto) e Ricerca (senza dipendenti) restano fuori.',
            hint: 'SELECT d.nome AS dipendente, dep.nome AS dipartimento FROM dipendenti d INNER JOIN dipartimenti dep ON d.dipartimento_id = dep.id;',
            validate: (ctx) => {
                if (ctx.lastErrorSqlState !== null) return false
                const ja = ctx.joinAnalysis
                if (!ja || ja.joins.length !== 1) return false
                if (ja.joins[0]?.type !== 'INNER') return false
                const tbls = getJoinedTableSet(ja)
                if (!tbls.has('dipendenti') || !tbls.has('dipartimenti')) return false
                if (ctx.rows.length !== 3) return false
                return (
                    ctx.rows.some((r) => rowContainsAllStrings(r, ['Damiano', 'Ingegneria'])) &&
                    ctx.rows.some((r) => rowContainsAllStrings(r, ['Claudia', 'Ingegneria'])) &&
                    ctx.rows.some((r) => rowContainsAllStrings(r, ['Marco', 'Design']))
                )
            },
        },
        {
            id: 'j2',
            prompt: 'Mostra tutti i dipendenti con il loro dipartimento usando una LEFT JOIN, così da includere anche Gabriella con dipartimento NULL.',
            hint: 'SELECT d.nome AS dipendente, dep.nome AS dipartimento FROM dipendenti d LEFT JOIN dipartimenti dep ON d.dipartimento_id = dep.id;',
            validate: (ctx) => {
                if (ctx.lastErrorSqlState !== null) return false
                const ja = ctx.joinAnalysis
                if (!ja || ja.joins.length !== 1) return false
                if (ja.joins[0]?.type !== 'LEFT') return false
                const tbls = getJoinedTableSet(ja)
                if (!tbls.has('dipendenti') || !tbls.has('dipartimenti')) return false
                if (ctx.rows.length !== 4) return false
                const hasGabriellaNull = ctx.rows.some(
                    (r) =>
                        rowContainsAllStrings(r, ['Gabriella']) &&
                        rowHasNullValue(r) &&
                        !rowContainsAllStrings(r, ['Ingegneria']) &&
                        !rowContainsAllStrings(r, ['Design']) &&
                        !rowContainsAllStrings(r, ['Ricerca'])
                )
                return (
                    hasGabriellaNull &&
                    ctx.rows.some((r) => rowContainsAllStrings(r, ['Damiano', 'Ingegneria'])) &&
                    ctx.rows.some((r) => rowContainsAllStrings(r, ['Claudia', 'Ingegneria'])) &&
                    ctx.rows.some((r) => rowContainsAllStrings(r, ['Marco', 'Design']))
                )
            },
        },
        {
            id: 'j3',
            prompt: 'Usa una RIGHT JOIN tra dipendenti e dipartimenti per includere anche il dipartimento Ricerca, che non ha ancora dipendenti (valore NULL sul dipendente).',
            hint: 'SELECT d.nome AS dipendente, dep.nome AS dipartimento FROM dipendenti d RIGHT JOIN dipartimenti dep ON d.dipartimento_id = dep.id;',
            validate: (ctx) => {
                if (ctx.lastErrorSqlState !== null) return false
                const ja = ctx.joinAnalysis
                if (!ja || ja.joins.length !== 1) return false
                if (ja.joins[0]?.type !== 'RIGHT') return false
                const tbls = getJoinedTableSet(ja)
                if (!tbls.has('dipendenti') || !tbls.has('dipartimenti')) return false
                if (ctx.rows.length !== 4) return false
                const hasRicercaNull = ctx.rows.some(
                    (r) =>
                        rowContainsAllStrings(r, ['Ricerca']) &&
                        rowHasNullValue(r) &&
                        !rowContainsAllStrings(r, ['Damiano']) &&
                        !rowContainsAllStrings(r, ['Claudia']) &&
                        !rowContainsAllStrings(r, ['Marco']) &&
                        !rowContainsAllStrings(r, ['Gabriella'])
                )
                return (
                    hasRicercaNull &&
                    ctx.rows.some((r) => rowContainsAllStrings(r, ['Damiano', 'Ingegneria'])) &&
                    ctx.rows.some((r) => rowContainsAllStrings(r, ['Claudia', 'Ingegneria'])) &&
                    ctx.rows.some((r) => rowContainsAllStrings(r, ['Marco', 'Design']))
                )
            },
        },
        {
            id: 'j4',
            prompt: 'Collega 3 tabelle con una JOIN a catena (dipendenti → dipartimenti → sedi) mostrando nome del dipendente, nome del dipartimento e città della sede.',
            hint: 'SELECT d.nome AS dipendente, dep.nome AS dipartimento, s.citta AS sede FROM dipendenti d INNER JOIN dipartimenti dep ON d.dipartimento_id = dep.id INNER JOIN sedi s ON dep.sede_id = s.id;',
            validate: (ctx) => {
                if (ctx.lastErrorSqlState !== null) return false
                const ja = ctx.joinAnalysis
                if (!ja || ja.joins.length < 2) return false
                const tbls = getJoinedTableSet(ja)
                if (!tbls.has('dipendenti') || !tbls.has('dipartimenti') || !tbls.has('sedi')) {
                    return false
                }
                return (
                    ctx.rows.some((r) =>
                        rowContainsAllStrings(r, ['Damiano', 'Ingegneria', 'Milano'])
                    ) &&
                    ctx.rows.some((r) =>
                        rowContainsAllStrings(r, ['Claudia', 'Ingegneria', 'Milano'])
                    ) &&
                    ctx.rows.some((r) => rowContainsAllStrings(r, ['Marco', 'Design', 'Roma']))
                )
            },
        },
    ],
}
