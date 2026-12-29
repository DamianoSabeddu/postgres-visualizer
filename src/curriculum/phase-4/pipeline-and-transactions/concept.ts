import type { ConceptConfig } from '../../types'

export const concept: ConceptConfig = {
    id: 'pipeline-and-transactions',
    phase: 4,
    area: 'Aggregazioni & Transazioni',
    title: 'Sottoquery (Subqueries) e Transazioni ACID',
    subtitle: 'Subquery scalari/IN/derivate e simulatore split-screen BEGIN / FOR UPDATE',
    available: false,
    defaultTable: 'ordini',
    seedSql: '',
    starterQuery: '',
    summary: 'Sottoquery a confronto con le JOIN e gestione dei lock transazionali concorrenti.',
    challenges: [],
}
