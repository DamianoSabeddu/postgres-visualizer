import type { ForeignKeyRelation, TableSchema, TableSnapshot } from '../services/db'
import type { GroupByAnalysis, JoinAnalysis } from '../services/ast'

export type CurriculumLocale = 'it' | 'en'

// =============================================================================
// CONCEPT & CHALLENGE TYPES
// =============================================================================

export interface ValidationContext {
    rows: Record<string, any>[]
    fields: string[]
    schema: TableSchema | null
    tables: string[]
    lastErrorSqlState: string | null
    lastSql: string
    sourceRows: Record<string, any>[]
    tablesData?: Record<string, TableSnapshot>
    tablesSchemas?: Record<string, TableSchema>
    foreignKeys?: ForeignKeyRelation[]
    joinAnalysis?: JoinAnalysis | null
    groupByAnalysis?: GroupByAnalysis | null
}

export interface ConceptChallenge {
    id: string
    prompt: string
    hint: string
    validate?: (ctx: ValidationContext) => boolean
}

export type VisualizerMode = 'table' | 'schema' | 'relations' | 'joins' | 'groupby'

export interface ConceptConfig {
    id: string
    phase: 1 | 2 | 3 | 4 | 5
    area:
        | 'Fondamenti'
        | 'Struttura (DDL) & Dati (DML)'
        | 'Relazioni'
        | 'Aggregazioni & Transazioni'
        | 'Indici & JSONB'
    title: string
    subtitle: string
    available: boolean
    visualizerMode?: VisualizerMode
    defaultTable: string
    seedSql: string
    starterQuery: string
    summary: string
    challenges: ConceptChallenge[]
}

// =============================================================================
// LESSON & WHITEBOARD TYPES
// =============================================================================

export interface AnatomyToken {
    id: string
    code: string
    role: string
    description: string
    color?: 'emerald' | 'sky' | 'amber' | 'purple' | 'rose' | 'slate'
}

export interface SkeletonCol {
    name: string
    type: string
    isPk?: boolean
    ruleBadge?: string
    placeholder?: string
    status?: 'normal' | 'added' | 'dropped' | 'modified'
}

export interface FlowColumn {
    key: string
    label: string
    highlight?: 'normal' | 'selected' | 'filtered' | 'dimmed' | 'added'
}

export interface FlowRow {
    id: string
    ctid?: string
    prevCtid?: string
    status: 'normal' | 'matched' | 'dimmed' | 'inserted' | 'updated' | 'deleted'
    cells: Record<string, string>
    changedCells?: Record<string, { before: string; after: string }>
}

export interface GateValue {
    col: string
    val: string
    highlight?: 'normal' | 'ok' | 'error' | 'auto'
}

export interface RelationGraphColumn {
    key: string
    label: string
    badge?: 'PK' | 'FK' | 'PK+FK'
}

export interface RelationGraphRow {
    id: string
    status?: 'normal' | 'highlight' | 'deleted' | 'updated' | 'blocked'
    cells: Record<string, string>
    changedCells?: Record<string, { before: string; after: string }>
}

export interface RelationGraphTable {
    id: string
    tableName: string
    role?: string
    position: 'left' | 'center' | 'right'
    columns: RelationGraphColumn[]
    rows: RelationGraphRow[]
}

export type RelationGraphEdgeState =
    | 'normal'
    | 'active'
    | 'blocked'
    | 'cascade'
    | 'set-null'
    | 'set-default'

export interface RelationGraphEdge {
    id: string
    fromTableId: string
    fromColKey: string
    toTableId: string
    toColKey: string
    cardinality?: string
    actionLabel?: string
    state?: RelationGraphEdgeState
    dashed?: boolean
}

export interface JoinMatchColumn {
    key: string
    label: string
    badge?: 'PK' | 'FK'
    highlight?: boolean
}

export interface JoinMatchRow {
    id: string
    status?: 'normal' | 'matched' | 'preserved-null' | 'excluded' | 'cross'
    cells: Record<string, string>
}

export interface JoinMatchTable {
    tableName: string
    alias?: string
    role?: string
    columns: JoinMatchColumn[]
    rows: JoinMatchRow[]
}

export interface JoinMatchEdge {
    id: string
    leftRowId: string
    rightRowId: string
    state?: 'matched' | 'cross' | 'dimmed'
}

export interface JoinMatchNullIndicator {
    side: 'left' | 'right'
    rowId: string
    label: string
}

export interface PipelineStagePill {
    step: number
    clause: string
    badge?: string
    status: 'active' | 'highlight' | 'blocked' | 'inactive'
}

export interface ExecutionOrderRow {
    writtenOrder: number
    clause: string
    snippet: string
    execStep: number
    role: string
    highlight?: boolean
}

export interface PipelineInputRow {
    id: string
    cells: Record<string, string>
    status: 'normal' | 'kept' | 'excluded'
    badge?: string
}

export interface PipelineBucketCard {
    id: string
    keyLabel: string
    rows: { id: string; text: string; highlightNull?: boolean }[]
    aggregates: { label: string; value: string; accent?: 'emerald' | 'sky' | 'amber' | 'purple' }[]
    status: 'normal' | 'accepted' | 'rejected'
    statusBadge?: string
}

export interface PipelineErrorBlock {
    sqlState: string
    stageLabel: string
    title: string
    detail: string
}

export type GroupByMotionMode =
    | 'agg-table'
    | 'agg-count'
    | 'agg-max'
    | 'agg-null-count'
    | 'groupby-source'
    | 'groupby-split'
    | 'groupby-calc'
    | 'having-ready'
    | 'having-gate'
    | 'having-result'
    | 'order-compare'
    | 'order-recap'

export type GroupByMotionCategory = 'Software' | 'Hardware' | 'Servizi'

export interface GroupByMotionRow {
    id: string
    categoria: GroupByMotionCategory
    agente: string
    importo: number
    importoLabel: string
    codicePromo: string | null
}

export interface GroupByMotionBucket {
    id: string
    categoria: GroupByMotionCategory
    rowIds: string[]
    count: number
    sum: number
    sumLabel: string
    passesHaving: boolean
    havingReason: string
}

export interface OrderClauseItem {
    execStep: number
    writtenOrder: number
    clause: string
    sqlLine: string
    microDesc: string
    isKeyJump?: boolean
    accent: 'emerald' | 'sky' | 'rose' | 'purple' | 'amber' | 'slate'
}

export interface OrderFunnelStep {
    step: number
    clause: string
    detail: string
    countLabel: string
    widthPercent: number
    accent: 'slate' | 'rose' | 'emerald' | 'purple' | 'amber' | 'sky'
}

export interface OrderGoldenRuleCard {
    id: string
    title: string
    example: string
    valid: boolean
    explanation: string
}

export interface GroupByMotionSceneData {
    kind: 'groupby-motion'
    mode: GroupByMotionMode
    tableName: string
    rows: GroupByMotionRow[]
    buckets?: GroupByMotionBucket[]
    havingExpression?: string
    whereReminder?: string
    orderClauses?: OrderClauseItem[]
    funnelSteps?: OrderFunnelStep[]
    goldenRules?: OrderGoldenRuleCard[]
    note?: string
}

export type WhiteboardScene =
    | {
        kind: 'empty-db'
        schemaName: string
        message: string
        droppedTableName?: string
    }
    | {
        kind: 'schema-skeleton'
        tableName: string
        columns: SkeletonCol[]
        note?: string
    }
    | {
        kind: 'table-flow'
        tableName: string
        columns: FlowColumn[]
        rows: FlowRow[]
        outputTitle?: string
        outputColumns?: string[]
        outputRows?: Record<string, string>[]
        note?: string
    }
    | {
        kind: 'constraint-gate'
        tableName: string
        incomingValues: GateValue[]
        ruleLabel: string
        verdict: 'pass' | 'block'
        sqlState?: string
        reason: string
        existingColumns: string[]
        existingRows: {
            cells: Record<string, string>
            highlight?: 'normal' | 'conflict' | 'inserted'
        }[]
    }
    | {
        kind: 'relation-graph'
        layout: 'parent-children' | 'junction'
        tables: RelationGraphTable[]
        edges: RelationGraphEdge[]
        note?: string
    }
    | {
        kind: 'join-match'
        joinLabel: string
        onLabel?: string
        leftTable: JoinMatchTable
        rightTable: JoinMatchTable
        edges: JoinMatchEdge[]
        nullIndicators?: JoinMatchNullIndicator[]
        outputTitle?: string
        outputColumns?: string[]
        outputRows?: Record<string, string>[]
        note?: string
    }
    | {
        kind: 'execution-pipeline'
        pipelineSteps?: PipelineStagePill[]
        orderComparison?: ExecutionOrderRow[]
        inputStage?: {
            title: string
            filterBadge?: string
            columns: string[]
            rows: PipelineInputRow[]
        }
        bucketsStage?: {
            title: string
            havingBadge?: string
            buckets: PipelineBucketCard[]
        }
        errorBlock?: PipelineErrorBlock
        outputTitle?: string
        outputBadges?: string[]
        outputColumns?: string[]
        outputRows?: Record<string, string>[]
        note?: string
    }
    | GroupByMotionSceneData

export interface WhiteboardFrame {
    badge: string
    caption: string
    commandSql?: string
    scene: WhiteboardScene
}

export interface LessonConcept {
    id: string
    label: string
    title: string
    explanation: string
    anatomyTitle: string
    anatomyLines: {
        indent?: number
        tokens: AnatomyToken[]
        suffix?: string
    }[]
    frames: WhiteboardFrame[]
}

export interface LessonSummaryItem {
    command: string
    effect: string
}

export interface LessonContent {
    conceptId: string
    phaseLabel: string
    title: string
    subtitle: string
    concepts: LessonConcept[]
    summaryItems: LessonSummaryItem[]
    goldenRule: string
}
