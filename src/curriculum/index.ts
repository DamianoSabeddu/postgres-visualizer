import type {
    ConceptConfig,
    CurriculumLocale,
    LessonContent,
} from './types'

// Phase 1 — Fondamenti
import { concept as selectWhereBasicsConcept } from './phase-1/select-where-basics/concept'
import { lesson as selectWhereBasicsLesson } from './phase-1/select-where-basics/lesson'
import { concept as dataTypesRangesConcept } from './phase-1/data-types-ranges/concept'
import { lesson as dataTypesRangesLesson } from './phase-1/data-types-ranges/lesson'
import { concept as sortingPaginationDistinctConcept } from './phase-1/sorting-pagination-distinct/concept'
import { lesson as sortingPaginationDistinctLesson } from './phase-1/sorting-pagination-distinct/lesson'

// Phase 2 — Struttura (DDL) & Dati (DML)
import { concept as ddlBasicsConcept } from './phase-2/ddl-basics/concept'
import { lesson as ddlBasicsLesson } from './phase-2/ddl-basics/lesson'
import { concept as ddlConstraintsConcept } from './phase-2/ddl-constraints/concept'
import { lesson as ddlConstraintsLesson } from './phase-2/ddl-constraints/lesson'
import { concept as dmlMutationsReturningConcept } from './phase-2/dml-mutations-returning/concept'
import { lesson as dmlMutationsReturningLesson } from './phase-2/dml-mutations-returning/lesson'

// Phase 3 — Relazioni
import { concept as foreignKeysCascadeConcept } from './phase-3/foreign-keys-cascade/concept'
import { lesson as foreignKeysCascadeLesson } from './phase-3/foreign-keys-cascade/lesson'
import { concept as joinsAndFkConcept } from './phase-3/joins-and-fk/concept'
import { lesson as joinsAndFkLesson } from './phase-3/joins-and-fk/lesson'

// Phase 4 — Aggregazioni & Transazioni
import { concept as groupByHavingConcept } from './phase-4/group-by-having/concept'
import { lesson as groupByHavingLesson } from './phase-4/group-by-having/lesson'
import { concept as pipelineAndTransactionsConcept } from './phase-4/pipeline-and-transactions/concept'

// Phase 5 — Indici & JSONB
import { concept as indexesFtsJsonbConcept } from './phase-5/indexes-fts-jsonb/concept'

export * from './types'

interface CurriculumPack {
    concepts: ConceptConfig[]
    lessonsByConceptId: Record<string, LessonContent>
}

const IT_CONCEPTS: ConceptConfig[] = [
    selectWhereBasicsConcept,
    dataTypesRangesConcept,
    sortingPaginationDistinctConcept,
    ddlBasicsConcept,
    ddlConstraintsConcept,
    dmlMutationsReturningConcept,
    foreignKeysCascadeConcept,
    joinsAndFkConcept,
    groupByHavingConcept,
    pipelineAndTransactionsConcept,
    indexesFtsJsonbConcept,
]

const IT_LESSONS_BY_CONCEPT_ID: Record<string, LessonContent> = {
    [selectWhereBasicsLesson.conceptId]: selectWhereBasicsLesson,
    [dataTypesRangesLesson.conceptId]: dataTypesRangesLesson,
    [sortingPaginationDistinctLesson.conceptId]: sortingPaginationDistinctLesson,
    [ddlBasicsLesson.conceptId]: ddlBasicsLesson,
    [ddlConstraintsLesson.conceptId]: ddlConstraintsLesson,
    [dmlMutationsReturningLesson.conceptId]: dmlMutationsReturningLesson,
    [foreignKeysCascadeLesson.conceptId]: foreignKeysCascadeLesson,
    [joinsAndFkLesson.conceptId]: joinsAndFkLesson,
    [groupByHavingLesson.conceptId]: groupByHavingLesson,
}

const IT_PACK: CurriculumPack = {
    concepts: IT_CONCEPTS,
    lessonsByConceptId: IT_LESSONS_BY_CONCEPT_ID,
}

const PACKS_BY_LOCALE: Partial<Record<CurriculumLocale, CurriculumPack>> = {
    it: IT_PACK,
}

const resolvePack = (locale: CurriculumLocale = 'it'): CurriculumPack =>
    PACKS_BY_LOCALE[locale] ?? IT_PACK

export const ROADMAP_CONCEPTS: ConceptConfig[] = IT_CONCEPTS
export const LESSONS_BY_CONCEPT_ID: Record<string, LessonContent> = IT_LESSONS_BY_CONCEPT_ID

export const getRoadmapConcepts = (locale: CurriculumLocale = 'it'): ConceptConfig[] =>
    resolvePack(locale).concepts

export const getConceptById = (
    id: string,
    locale: CurriculumLocale = 'it'
): ConceptConfig | undefined => resolvePack(locale).concepts.find((c) => c.id === id)

export const getLessonsByConceptId = (
    locale: CurriculumLocale = 'it'
): Record<string, LessonContent> => resolvePack(locale).lessonsByConceptId

export const getLessonByConceptId = (
    conceptId: string,
    locale: CurriculumLocale = 'it'
): LessonContent | null => resolvePack(locale).lessonsByConceptId[conceptId] ?? null
