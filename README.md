# Postgres Visualizer

**Postgres Visualizer** is a lightweight, zero-backend web application for visually learning **PostgreSQL** and relational algebra directly in the browser. It runs [PGlite](https://github.com/electric-sql/pglite) (PostgreSQL compiled to WebAssembly) entirely in RAM—no external database server required.

Built with **Vue 3**, **TypeScript**, **Tailwind CSS v4**, **Pinia**, **CodeMirror 6**, and **`pgsql-ast-parser`**, it analyzes every SQL query via AST before execution and uses PostgreSQL's internal physical row address (`ctid`) to highlight matched rows and projected columns accurately.

## Project Structure

```text
├─ scripts
│  └─ check-i18n.mjs       # Verifies 100% IT/EN key parity, placeholders & special chars
├─ src
│  ├─ composables          # Shared reactive utilities (locale, reduced motion, timers, scroll reveal, SVG curves)
│  ├─ components
│  │  ├─ editor            # SqlEditor.vue – CodeMirror 6 wrapper with SQL highlighting
│  │  ├─ lesson
│  │  │  └─ whiteboard     # ConceptWhiteboard.vue shell, Magic Move composables & scene components
│  │  └─ visualizer        # Live Lab visualizers (Table, Schema, join/, relation/, groupby/)
│  ├─ curriculum           # Modular content packs per phase/step (types.ts, shared/, phase-1..5/, index.ts)
│  ├─ i18n                 # vue-i18n setup & 8 modular IT/EN namespaces (common, nav, roadmap, lesson, whiteboard, lab, visualizers, sqlErrors)
│  ├─ services
│  │  ├─ ast               # Domain-split SQL AST parsing (types, utils, join, groupby, core, index)
│  │  ├─ db.ts             # Singleton PGlite wrapper (init, schema reset, ctid queries)
│  │  ├─ sqlErrorCatalog.ts # Single localized catalog for PostgreSQL SQLSTATE errors
│  │  └─ sqlFormatter.ts   # SQL pretty-printer for the playground editor
│  ├─ store
│  │  ├─ dbStoreHelpers.ts # Pure DML row-diff, challenge storage & snapshot helpers
│  │  └─ useDbStore.ts     # Pinia store orchestrating boot, concept loading & execution
│  ├─ views
│  │  ├─ HomeView.vue      # Split-screen SQL playground + collapsible challenges panel
│  │  ├─ LessonView.vue    # Interactive theory, clickable SQL anatomy & whiteboard
│  │  └─ RoadmapView.vue   # Concept roadmap grouped by topic area
│  ├─ App.vue              # App shell (sidebar navigation, header, IT/EN toggle, PGlite status, theme)
│  └─ main.ts
├─ package.json
└─ vite.config.ts
```

## Features

- **In-Browser PostgreSQL (WASM):** Real PostgreSQL engine running locally via `@electric-sql/pglite` with instant startup.
- **AST-Based Query Analysis:** `src/services/ast/` parses queries with `pgsql-ast-parser`, catches syntax errors early, extracts target tables/columns, JOIN clauses, and `GROUP BY` pipelines, and serializes predicates via `toSql.expr`.
- **100% Semantic Highlighting via `ctid`:** Runs silent shadow queries against PostgreSQL's hidden `ctid` column so any valid predicate (`ILIKE`, `BETWEEN`, `IS NULL`, `IN`, `<>`) highlights the exact matching tuples—even without selecting `id` or when returning zero rows.
- **Instant Schema Reset:** Safely run destructive statements (`DELETE`, `UPDATE`, `DROP`) and restore the active dataset in milliseconds via schema-level resets (`db.exec`).
- **Interactive Roadmap & Guided Challenges:** Eliminates blank-canvas paralysis with dedicated datasets (`utenti`, `prodotti`), theory summaries, and toggleable hints, plus locked previews for upcoming phases.
- **IDE-Like UX:** CodeMirror 6 editor with `Cmd/Ctrl + Enter` execution shortcut and Dark/Light mode powered by `@vueuse/core`.

## Getting Started

Prerequisites: **Node 20+** and **npm**.

```bash
# Clone the repo
git clone https://github.com/DamianoSabeddu/postgres-visualizer.git
cd postgres-visualizer

# Install dependencies
npm install

# Start the development server
npm run dev
```

Open `http://localhost:5173` in your browser.

### Type-Check, i18n Check & Production Build

```bash
npm run check:i18n # verifies IT/EN dictionary parity and placeholders
npm run build      # runs npm run check:i18n && vue-tsc -b && vite build
npm run preview    # preview the production bundle locally
```

## Architecture Overview

### Database Layer (`src/services/db.ts`)

| Function                           | Purpose                                                                                |
| :--------------------------------- | :------------------------------------------------------------------------------------- |
| `initDb(seedSql)`                  | Lazily boots PGlite, resets `public` schema, and executes `seedSql` via `db.exec()`.   |
| `resetDatabase(seedSql)`           | Drops and recreates the `public` schema with the active concept's seed script.         |
| `executeSql(sql)`                  | Executes a single SQL query via `db.query()` and returns result rows.                  |
| `fetchSourceWithCtid(table)`       | Reads all rows from `table` including the physical `ctid::text AS _ctid` address.      |
| `fetchMatchingCtids(table, where)` | Returns a `Set<string>` of `_ctid` addresses satisfying the serialized `WHERE` clause. |

### State Management (`src/store/useDbStore.ts`)

`useDbStore` is the single source of truth for runtime state:

- **Engine lifecycle:** `isReady`, `isBooting`, `bootDatabase()` (invoked once in `App.vue`).
- **Concept & editor state:** `activeConcept`, `activeTable`, `activeQuery`, `loadConcept()`, `resetCurrentDataset()`.
- **Execution & visualization:** `sourceRows`, `results`, `matchedCtids`, `queryMeta`, `currentError`, `runQuery()`.

### Views & Components

- **`App.vue`:** Main shell providing sidebar view switching (`roadmap` / `playground`), single-boot PGlite initialization, WASM readiness badge, and theme toggle.
- **`RoadmapView.vue`:** Displays all 5 roadmap areas. Concepts with `available: true` launch the playground with their dedicated schema; concepts with `available: false` render as upcoming phase previews.
- **`HomeView.vue`:** Split-screen playground pairing `SqlEditor.vue` and the collapsible _Guide & Challenges_ panel on the left with `TableVisualizer.vue` on the right.
- **`TableVisualizer.vue`:** Pure visual component driven by `matchedCtids` (hiding `_ctid` from display) and AST column metadata.

## Roadmap

| Phase       | Status    | Focus                                                                                                      |
| :---------- | :-------- | :--------------------------------------------------------------------------------------------------------- |
| **Phase 1** | Completed | Interactive Roadmap, `ctid` semantic filtering, instant schema reset                                       |
| **Phase 2** | Planned   | Live DDL (`CREATE`/`ALTER TABLE`) with code-to-column hover & DML (`INSERT`/`UPDATE`/`DELETE`/`RETURNING`) |
| **Phase 3** | Planned   | Multi-table relations (`1:M`, `M:N`), SVG Bezier `JOIN` arcs & `ON DELETE` simulator                       |
| **Phase 4** | Planned   | `GROUP BY` / `HAVING` execution pipeline & split-screen transaction lock simulator                         |
| **Phase 5** | Planned   | `EXPLAIN ANALYZE` (`Seq Scan` vs `Index Scan`), Full-Text Search (`tsvector`/`GIN`) & `JSONB` explorer     |

## Contributing

Pull requests are welcome. Before opening a PR, make sure TypeScript compilation and the Vite production build succeed cleanly:

```bash
npm run build
```
