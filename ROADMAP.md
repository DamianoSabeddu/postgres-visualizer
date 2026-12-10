# ROADMAP — Postgres Visualizer

> **Regola per gli agenti:** esegui un solo task alla volta su richiesta esplicita dell'utente. Aggiorna `[ ]` in `[x]` solo dopo che `npm run build` passa senza errori.

## Milestone 1 — Rifinitura Didattica Fasi 1–2 (Priorità Immediata)

- [x] **M1.1 — Riallineamento titoli e acronimi:** rinominare 1.2 in "Filtri Avanzati (BETWEEN, IN, ILIKE e NULL)", esplicitare DDL (Struttura) e DML (Dati) in `concepts.ts` e `lessons.ts`.
- [ ] **M1.2 — Tipi di Dato in 2.1 e PK vs SERIAL in 2.2:** aggiungere il concetto sui Tipi di Dato (`INT`, `NUMERIC`, `VARCHAR`/`TEXT`, `BOOLEAN`, `TIMESTAMPTZ`) all'inizio di `ddl-basics` e il concetto `PRIMARY KEY` vs `SERIAL`/`IDENTITY` (inclusa PK composita) all'inizio di `ddl-constraints`.
- [ ] **M1.3 — Nuova Lezione 1.3 (`ORDER BY`, `LIMIT`, `OFFSET`, `DISTINCT`):** aggiungere tappa in `concepts.ts` + lezione e lavagne in `lessons.ts`.
- [ ] **M1.4 — Auto-verifica sfide nel Laboratorio:** aggiungere una funzione `validate` opzionale sulle `ConceptChallenge` con badge "Completata" e salvataggio progressi in `localStorage`.

## Milestone 2 — Fase 3: Relazioni Multi-Tabella & JOIN

- [ ] **M2.1 — Supporto Multi-Tabella nello Store:** estendere `useDbStore.ts` e `db.ts` per tracciare snapshot/dati di più tabelle contemporaneamente (`tablesData` + relazioni FK da `pg_constraint`).
- [ ] **M2.2 — Lezione + Lab 3.1 (`FOREIGN KEY` e `ON DELETE`):** spiegazione e simulazione reale in PGlite di `REFERENCES`, `ON DELETE RESTRICT`, `CASCADE` e `SET NULL` (es. `clienti` -> `ordini`).
- [ ] **M2.3 — Visualizzatore `JoinVisualizer.vue` e Lab 3.2:** `INNER`, `LEFT`, `RIGHT`, `CROSS JOIN` con collegamento visivo tra righe PK/FK tramite archi SVG.

## Milestone 3 — Fase 4: Aggregazioni & Transazioni

- [ ] **M3.1 — Pipeline `GROUP BY` / `HAVING`:** visualizzatore a bucket dell'ordine reale di esecuzione SQL (`FROM -> WHERE -> GROUP BY -> HAVING -> SELECT -> ORDER BY`).
- [ ] **M3.2 — Transazioni ACID e Lock:** pannello split-screen per `BEGIN`, `COMMIT`, `ROLLBACK` e comportamento dei lock.

## Milestone 4 — Fase 5: Internals, Test & Produzione

- [ ] **M4.1 — Suite Test Vitest:** aggiungere test unitari su `src/services/ast.ts` e sulla logica di diff MVCC.
- [ ] **M4.2 — `EXPLAIN ANALYZE` e Indici:** confronto visivo `Seq Scan` vs `Index Scan` su dataset da 5.000+ righe in PGlite.
- [ ] **M4.3 — `JSONB` e Full-Text Search:** operatori `->`, `->>`, `@>` e ricerca con `tsvector` / indice `GIN`.
