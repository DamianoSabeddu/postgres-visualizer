# AGENTS.md — Postgres Visualizer Engineering Rules

## 1. Mission & Product Flow

Postgres Visualizer is a zero-backend educational platform for learning PostgreSQL visually in the browser via WebAssembly (PGlite).
The user journey is strictly 3 steps:

1. **Roadmap (`RoadmapView.vue`)**: choose a concept.
2. **Lesson (`LessonView.vue`)**: theory + clickable SQL anatomy + step-by-step visual whiteboard (`ConceptWhiteboard.vue`).
3. **Laboratory (`HomeView.vue`)**: live SQL editor + real PGlite execution + visualizers (`TableVisualizer.vue`, `SchemaVisualizer.vue`).

## 2. Locked Tech Stack (DO NOT add dependencies without explicit approval)

- **Framework**: Vue 3 (`<script setup lang="ts">` only, Composition API, no Options API).
- **Language**: TypeScript (strict, must pass `vue-tsc -b`).
- **State**: Pinia (`src/store/useDbStore.ts` is the single source of truth).
- **Styling**: Tailwind CSS v4 (utility classes only, avoid custom CSS except tiny Vue `<Transition>` helpers).
- **Icons**: `lucide-vue-next`.
- **Database**: `@electric-sql/pglite` (in-memory WASM PostgreSQL).
- **SQL Parser**: `pgsql-ast-parser` + CodeMirror 6 (`vue-codemirror`, `@codemirror/lang-sql`).
- **Theme**: Dark/Light mode via `@vueuse/core` (`useDark`).

## 3. Strict Architecture Boundaries

Follow **View -> Store -> Service -> Visualizer**:

- **Views (`src/views/`)**: orchestrate layout and user events. Never import `PGlite` or call `src/services/db.ts` directly.
- **Store (`src/store/useDbStore.ts`)**: owns database lifecycle, active concept, query execution, AST metadata, `matchedCtids`, DML diffs, and `SQLSTATE` error parsing.
- **Services (`src/services/`)**:
    - `db.ts`: singleton PGlite wrapper, schema reset (`db.exec`), single query (`db.query`), `ctid` shadow queries, and `pg_catalog` introspection.
    - `ast.ts`: pure SQL parsing and metadata extraction. No side effects or DB access.
- **Visualizers (`src/components/visualizer/`)**: pure presentation components driven strictly by props from the store. Never execute SQL inside visualizers.
- **Data (`src/data/`)**:
    - `concepts.ts`: roadmap metadata, seed SQL, starter queries, and lab challenges.
    - `lessons.ts`: data-driven theory, anatomy tokens, and whiteboard frames keyed by `concept.id`.

## 4. UI / UX & Didactic Conventions

- **Language**: All UI copy, lessons, hints, and error explanations must be in clear, beginner-friendly **Italian** (avoid unexplained acronyms; always introduce DDL as "Struttura" and DML as "Dati").
- **Color System**: Primary accent is `emerald` (`emerald-500`/`emerald-600`). Semantic states: `emerald` (selected/added/pass), `amber` (updated/warning/PK), `red`/`rose` (deleted/error/blocked), `sky` (data types), `purple` (UNIQUE/RETURNING).
- **Dark Mode Parity**: Every new element must explicitly support both light and `dark:` classes.
- **Monospace**: Use `font-mono` for all SQL keywords, column names, types, `ctid`, and `SQLSTATE` codes.
- **Scroll Safety**: Inside `flex flex-col overflow-y-auto` containers, always apply `shrink-0` to card children so panels never squash vertically.
- **No Redundant Simulators**: Lessons use ONLY `ConceptWhiteboard.vue` (step-by-step with prev/next arrows, no autoplay). Live execution belongs strictly in `HomeView.vue`.

## 5. Workflow & Definition of Done

- Work on **one task ID at a time** from `ROADMAP.md`.
- Always present a brief implementation plan listing files to touch before editing code.
- Never refactor unrelated files or invent unrequested features.
- Before finishing any task:
    1. Run `npm run build` (`vue-tsc -b && vite build`) and ensure 0 TypeScript or build errors.
    2. Update the completed task checkbox in `ROADMAP.md`.
    3. Summarize exact files changed and how to manually test the change.
