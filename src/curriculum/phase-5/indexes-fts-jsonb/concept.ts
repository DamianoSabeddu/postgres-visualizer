import type { ConceptConfig } from '../../types'

export const concept: ConceptConfig = {
    id: 'indexes-fts-jsonb',
    phase: 5,
    area: 'Indici & JSONB',
    title: 'EXPLAIN ANALYZE, Indici B-Tree/GIN e JSONB',
    subtitle: 'Confronto Seq Scan vs Index Scan e Full-Text Search con tsvector',
    available: false,
    defaultTable: 'eventi',
    seedSql: '',
    starterQuery: '',
    summary: 'Analisi dei piani di esecuzione reali su migliaia di righe in PGlite.',
    challenges: [],
}
