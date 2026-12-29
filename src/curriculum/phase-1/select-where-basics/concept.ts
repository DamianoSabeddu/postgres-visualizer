import type { ConceptConfig } from '../../types'
import { sameSortedStrings, sameExactStrings } from '../../shared/validators'

export const concept: ConceptConfig = {
    id: 'select-where-basics',
    phase: 1,
    area: 'Fondamenti',
    title: 'Leggere e Filtrare i Dati (SELECT e WHERE)',
    subtitle: 'Come è fatta una tabella, come scegliere le colonne e filtrare le righe',
    available: true,
    defaultTable: 'utenti',
    seedSql: `
      CREATE TABLE utenti (
        id SERIAL PRIMARY KEY,
        nome VARCHAR(50) NOT NULL,
        ruolo VARCHAR(20) NOT NULL,
        attivo BOOLEAN DEFAULT true
      );
      INSERT INTO utenti (nome, ruolo, attivo) VALUES
        ('Damiano', 'Admin', true),
        ('Mario', 'User', true),
        ('Luigi', 'User', false),
        ('Claudia', 'Editor', true);
    `,
    starterQuery: "SELECT nome, ruolo FROM utenti WHERE ruolo = 'User' AND attivo = true;",
    summary:
        'La clausola WHERE scarta le righe che non soddisfano il predicato logico (Restrizione), mentre la SELECT estrae solo gli attributi richiesti (Proiezione).',
    challenges: [
        {
            id: 'c1',
            prompt: "Estrai solo i nomi degli utenti che NON hanno ruolo 'User'.",
            hint: "Usa l'operatore <> oppure != nella clausola WHERE.",
            validate: (ctx) => {
                if (ctx.lastErrorSqlState !== null) return false
                if (!sameExactStrings(ctx.fields, ['nome'])) return false
                const names = ctx.rows.map((r) => String(r.nome))
                return sameSortedStrings(names, ['Damiano', 'Claudia'])
            },
        },
        {
            id: 'c2',
            prompt: "Mostra tutte le colonne degli utenti che hanno ruolo 'Admin' oppure non sono attivi (attivo = false).",
            hint: "Usa SELECT * FROM utenti WHERE ruolo = 'Admin' OR attivo = false;",
            validate: (ctx) => {
                if (ctx.lastErrorSqlState !== null) return false
                const requiredFields = ['id', 'nome', 'ruolo', 'attivo']
                if (!requiredFields.every((f) => ctx.fields.includes(f))) return false
                const names = ctx.rows.map((r) => String(r.nome))
                return sameSortedStrings(names, ['Damiano', 'Luigi'])
            },
        },
    ],
}
