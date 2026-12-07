import { defineStore } from 'pinia'
import { ref } from 'vue'
import {
    initDb,
    executeSql,
    resetDatabase,
    fetchSourceWithCtid,
    fetchMatchingCtids,
} from '../services/db'
import { analyzeSql, type QueryMetadata } from '../services/ast'
import { ROADMAP_CONCEPTS, type ConceptConfig } from '../data/concepts'

const INITIAL_CONCEPT = ROADMAP_CONCEPTS[0]!

export const useDbStore = defineStore('db', () => {
    const isReady = ref(false)
    const isBooting = ref(false)

    const activeConcept = ref<ConceptConfig>(INITIAL_CONCEPT)
    const activeTable = ref<string>(INITIAL_CONCEPT.defaultTable)
    const activeQuery = ref<string>(INITIAL_CONCEPT.starterQuery)

    const sourceRows = ref<any[]>([])
    const results = ref<any[]>([])
    const matchedCtids = ref<Set<string>>(new Set())
    const currentError = ref<string | null>(null)
    const queryMeta = ref<QueryMetadata | null>(null)

    const refreshSource = async () => {
        sourceRows.value = await fetchSourceWithCtid(activeTable.value)
    }

    const runQuery = async (sqlString: string) => {
        if (!isReady.value) return

        const { meta, error } = analyzeSql(sqlString)
        if (error) {
            currentError.value = error
            results.value = []
            matchedCtids.value = new Set()
            queryMeta.value = null
            return
        }

        queryMeta.value = meta

        try {
            const targetTable = meta?.tables[0] || activeTable.value
            activeTable.value = targetTable

            const res = await executeSql(sqlString)
            results.value = res.rows
            await refreshSource()

            if (meta?.statementType === 'select') {
                matchedCtids.value = await fetchMatchingCtids(targetTable, meta.whereSql)
            } else {
                matchedCtids.value = new Set()
            }

            currentError.value = null
        } catch (err: any) {
            currentError.value = err.message
            results.value = []
            matchedCtids.value = new Set()
        }
    }

    const bootDatabase = async () => {
        if (isReady.value || isBooting.value) return
        isBooting.value = true
        try {
            await initDb(activeConcept.value.seedSql)
            activeTable.value = activeConcept.value.defaultTable
            isReady.value = true
            await runQuery(activeQuery.value)
        } catch (err: any) {
            currentError.value = 'Errore DB: ' + err.message
        } finally {
            isBooting.value = false
        }
    }

    const loadConcept = async (concept: ConceptConfig) => {
        if (!concept.available) return

        activeConcept.value = concept
        activeTable.value = concept.defaultTable
        activeQuery.value = concept.starterQuery

        if (!isReady.value) {
            await bootDatabase()
            return
        }

        try {
            await resetDatabase(concept.seedSql)
            await runQuery(concept.starterQuery)
        } catch (err: any) {
            currentError.value = 'Errore Caricamento Concetto: ' + err.message
        }
    }

    const resetCurrentDataset = async () => {
        if (!isReady.value) return
        try {
            activeTable.value = activeConcept.value.defaultTable
            activeQuery.value = activeConcept.value.starterQuery
            await resetDatabase(activeConcept.value.seedSql)
            await runQuery(activeConcept.value.starterQuery)
            currentError.value = null
        } catch (err: any) {
            currentError.value = 'Errore Reset: ' + err.message
        }
    }

    return {
        isReady,
        isBooting,
        activeConcept,
        activeTable,
        activeQuery,
        sourceRows,
        results,
        matchedCtids,
        currentError,
        queryMeta,
        bootDatabase,
        loadConcept,
        resetCurrentDataset,
        runQuery,
    }
})