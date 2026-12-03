import { defineStore } from 'pinia'
import { ref } from 'vue'
import { initDb, executeSql } from '../services/db'
import { analyzeSql, type QueryMetadata } from '../services/ast'

export const useDbStore = defineStore('db', () => {
    const isReady = ref(false)
    const results = ref<any[]>([])
    const currentError = ref<string | null>(null)

    // Salviamo i metadati dell'AST per usarli nell'interfaccia
    const queryMeta = ref<QueryMetadata | null>(null)

    const bootDatabase = async () => {
        try {
            await initDb()
            isReady.value = true
        } catch (err: any) {
            currentError.value = "Errore DB: " + err.message
        }
    }

    const runQuery = async (sqlString: string) => {
        if (!isReady.value) return

        // 1. FASE DI ANALISI (Semantica)
        const { ast, meta, error } = analyzeSql(sqlString)

        // Se la sintassi è errata, blocchiamo tutto subito
        if (error) {
            currentError.value = error
            results.value = []
            queryMeta.value = null
            return
        }

        // Stampiamo l'AST in console per studiarne la struttura!
        console.log("AST Generato:", ast)
        console.log("Metadati estratti:", meta)

        queryMeta.value = meta

        // 2. FASE DI ESECUZIONE (Dati reali)
        try {
            const res = await executeSql(sqlString)
            results.value = res.rows
            currentError.value = null
        } catch (err: any) {
            currentError.value = err.message
            results.value = []
        }
    }

    return { isReady, results, currentError, queryMeta, bootDatabase, runQuery }
})