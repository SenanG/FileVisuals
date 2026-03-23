# Agent Guide — Corpus Bubble Visualizer

This file is for AI agents (Claude Code, etc.) working on this repository.

---

## Project overview

Electron + React desktop app. Scans local folders, extracts text from documents, categorizes files, generates short descriptions using a local Ollama LLM, and displays an interactive D3 bubble chart.

**Stack:** Electron 31 · React 18 · Vite (via electron-vite) · TypeScript · Tailwind · D3 · Zustand · better-sqlite3 · Ollama

---

## Running the project

### Full Electron app
```bash
cd .claude/worktrees/nifty-noyce
npm run dev
```
Requires `npm run rebuild` once after install (rebuilds better-sqlite3 for Electron's Node ABI).

### Browser preview (mock data, no Electron)
```bash
npm run dev:renderer   # http://localhost:5173
```
Use this for UI changes. No file system or Ollama access — uses `src/mockAPI.ts`.

### Build
```bash
npm run build:only   # compile only
npm run build        # compile + DMG
```

---

## Critical config detail

The electron-vite config file **must** be named `electron.vite.config.ts` (dots, not hyphens). `electron-vite.config.ts` is ignored by the build tool.

---

## Key file map

| File | Role |
|------|------|
| `electron/main.ts` | Main process: IPC handlers, Ollama auto-start, window creation |
| `electron/preload.ts` | Context bridge — exposes `window.corpusAPI` to renderer |
| `electron/ipc/scanner.ts` | Recursive file walk, extension allowlist |
| `electron/ipc/extractor.ts` | Per-format text extraction (PDF, DOCX, PPTX, XLSX, etc.) |
| `electron/ipc/categorizer.ts` | Hybrid BM25 + keyword scoring → category assignment |
| `electron/ipc/describer.ts` | Ollama LLM call → rule-based fallback for descriptions |
| `electron/ipc/db.ts` | SQLite schema: `scan_sessions`, `files`, `categories` |
| `src/views/SetupView.tsx` | Folder picker + file review UI |
| `src/views/OverviewView.tsx` | Bubble chart + detail panel layout |
| `src/components/BubbleChart.tsx` | D3 force simulation, 400 ticks, boundary repulsion |
| `src/components/DetailPanel.tsx` | Category detail: description cards, file type bars |
| `src/components/SearchChips.tsx` | Query chips — dynamic per selected category, copy to clipboard |
| `src/store/corpusStore.ts` | Zustand store — all shared state |
| `src/mockAPI.ts` | Mock for browser preview — install only when `window.corpusAPI` absent |
| `electron.vite.config.ts` | Build config (dots, not hyphens) |

---

## Allowed file types

```ts
'.pdf', '.docx', '.doc', '.txt', '.md',
'.pptx', '.ppt', '.xlsx', '.xls', '.xlsm', '.csv'
```

No code files (`.py`, `.ts`, `.js`, etc.) — intentionally excluded.

---

## IPC channels

| Channel | Direction | Description |
|---------|-----------|-------------|
| `corpus:selectFolders` | renderer → main | Opens native folder picker dialog |
| `corpus:estimateCount` | renderer → main | Count matching files without full scan |
| `corpus:scanFolders` | renderer → main | Full recursive scan, returns file list + session ID |
| `corpus:processCorpus` | renderer → main | Extract → categorize → describe pipeline |
| `corpus:getCategories` | renderer → main | Fetch aggregated category rows from DB |
| `corpus:getCategoryFiles` | renderer → main | Fetch files for one category |
| `corpus:progress` | main → renderer | Progress events during `processCorpus` |

---

## Description pipeline

1. `extractText()` — pulls text from the file (format-specific)
2. `categorizeFile()` — hybrid BM25 + keyword scoring returns `{ category, scores }`
3. `generateDescription()` — tries Ollama first (`llama3:latest` preferred), falls back to rule-based parser
   - Ollama prompt: 5–8 word label, specific topic, no filler phrases
   - Rule-based: parses filename stem for doc type, course code, year, topic words

---

## State management

Zustand store at `src/store/corpusStore.ts`. Key fields:

- `selectedFolders` — folder paths chosen by user
- `discoveredFiles` / `includedFileIds` — scan results + selection state
- `currentSessionId` — SQLite session
- `categories` / `selectedCategory` / `categoryFiles` — visualization state
- `publicSafeMode` — hides filenames/paths (default: `true`, toggle: `Cmd+Shift+P`)

---

## Gotchas

- **`better-sqlite3` ABI mismatch** — run `npm run rebuild` after `npm install` or upgrading Electron
- **Preload path** — `createWindow()` uses `path.join(__dirname, '../preload/index.js')` because electron-vite builds to `out/main/` and `out/preload/`
- **Mock API guard** — `installMockAPI()` in `src/main.tsx` only runs when `window.corpusAPI` is undefined (i.e. outside Electron)
- **Config filename** — must be `electron.vite.config.ts`, not `electron-vite.config.ts`
- **Ollama is non-blocking** — `startOllama()` is called with `.catch(() => {})` so the app starts even if Ollama is unavailable; rule-based descriptions are used as fallback

---

## Adding a new file type

1. Add the extension to `ALLOWED_EXTENSIONS` in `electron/ipc/scanner.ts`
2. Add a `case` in `extractText()` in `electron/ipc/extractor.ts`
3. Add the label to `EXTENSION_LABELS` in `src/views/SetupView.tsx` and `src/components/DetailPanel.tsx`
4. Add an icon case in the file list icon logic in `src/views/SetupView.tsx`

## Adding a new category

1. Add the name to `CATEGORIES` in `electron/ipc/categorizer.ts`
2. Add scoring rules to `CATEGORY_RULES` in `categorizer.ts`
3. Add a static description to `CATEGORY_DESCRIPTIONS` in `src/components/DetailPanel.tsx`
4. Add query chips to `CATEGORY_CHIPS` in `src/components/SearchChips.tsx`
5. Add rule-based description logic in `ruleBasedDescription()` in `electron/ipc/describer.ts`
6. Add mock files to `src/mockAPI.ts` and include the category in `CATEGORY_NAMES`
