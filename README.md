# Corpus Bubble Visualizer

A local-only Electron desktop app that scans your folders, categorizes your documents, and displays them as an interactive bubble chart — built as a live demo companion for [Stella](https://github.com/your-org/stella), a local semantic search product.

All processing runs fully offline. No files or descriptions are ever sent to a server.

---

## Screenshots

### Folder selection
Pick one or more folders to scan. Only supported document types are included.

![Folder selection](docs/screenshot-setup.png)

### File review
Review and deselect individual files before processing. Filter by type or filename.

![File review](docs/screenshot-review.png)

### Bubble overview
Files grouped into categories, sized by count. Click any bubble to explore.

![Bubble overview](docs/screenshot-overview.png)

### Category detail
Per-file descriptions, file type breakdown, and contextual search suggestions.

![Category detail](docs/screenshot-detail.png)

> **Adding screenshots:** Run the app, use `Cmd+Shift+4` to capture each screen, and save the files into `docs/` with the names above.

---

## Supported file types

| Format | Extensions | Text extraction |
|--------|-----------|-----------------|
| PDF | `.pdf` | Full text (first 2 pages) |
| Word | `.docx`, `.doc` | Full text (`.docx` only) |
| PowerPoint | `.pptx`, `.ppt` | Slide text (`.pptx` only, first 3 slides) |
| Excel | `.xlsx`, `.xlsm`, `.xls` | Cell values (`.xlsx`/`.xlsm` only) |
| Text / Markdown | `.txt`, `.md` | Full text |
| CSV | `.csv` | First 6 rows |

---

## Categories

Files are automatically sorted into:

- **School** — assignments, lecture notes, lab reports, exams
- **Work** — proposals, meeting notes, reports, roadmaps
- **Stella** — project files, pitch decks, research docs
- **Presentations** — slide decks, posters
- **Career** — resumes, cover letters, interview prep
- **Personal** — journals, goals, budgets, notes
- **Tax & Finance** — tax documents, invoices, financial records

---

## Dependencies

### Runtime
| Package | Version | Purpose |
|---------|---------|---------|
| `electron` | ^31 | Desktop app shell |
| `react` + `react-dom` | ^18 | UI framework |
| `d3` | ^7 | Bubble chart / force simulation |
| `zustand` | ^4 | Global state management |
| `better-sqlite3` | ^12.8 | Local SQLite database |
| `ollama` | ^0.6 | Local LLM descriptions |
| `mammoth` | ^1.7 | DOCX text extraction |
| `pdf-parse` | ^1.1 | PDF text extraction |
| `adm-zip` | ^0.5 | PPTX / XLSX parsing |
| `natural` | ^6 | NLP utilities |

### Dev
| Package | Purpose |
|---------|---------|
| `electron-vite` | Build toolchain |
| `electron-builder` | Packaging / DMG |
| `electron-rebuild` | Rebuild native modules for Electron |
| `vite` + `@vitejs/plugin-react` | Renderer bundler |
| `tailwindcss` | Styling |
| `typescript` | Type safety |

### External
| Tool | Purpose |
|------|---------|
| [Ollama](https://ollama.ai) | Local LLM inference (optional — rule-based fallback if unavailable) |

---

## Setup

### Prerequisites

- Node.js 20+
- [Ollama](https://ollama.ai) installed with at least one model pulled:
  ```bash
  ollama pull llama3
  ```

### Install

```bash
cd .claude/worktrees/nifty-noyce
npm install
npm run rebuild   # rebuild native modules for Electron
```

### Run (development)

```bash
npm run dev
```

Ollama starts automatically if it isn't already running. The app opens an Electron window — click **Add Folder**, pick your folders, then **Scan Selected Folders** → **Generate Overview**.

### Browser preview (no Electron)

```bash
npm run dev:renderer
```

Opens at `http://localhost:5173` with mock data. Useful for UI iteration without rebuilding Electron.

### Build

```bash
npm run build:only   # compile all bundles
npm run build        # compile + package as DMG
```

---

## Public safe mode

Enabled by default. Hides all filenames and paths — only anonymous descriptions are shown. Toggle with `Cmd+Shift+P` (Mac) or `Ctrl+Shift+P` (Windows/Linux).

---

## Architecture

```
electron/
  main.ts          — app lifecycle, IPC handlers, Ollama auto-start
  preload.ts       — context bridge exposing corpusAPI to renderer
  ipc/
    scanner.ts     — recursive directory walk, extension filtering
    extractor.ts   — per-format text extraction
    categorizer.ts — hybrid BM25 + keyword scoring (9 categories)
    describer.ts   — Ollama LLM → rule-based fallback descriptions
    db.ts          — SQLite schema and queries

src/
  views/
    SetupView.tsx    — folder picker + file review
    OverviewView.tsx — bubble chart + detail panel
  components/
    BubbleChart.tsx  — D3 force simulation bubble chart
    DetailPanel.tsx  — category info, file type bars, descriptions
    SearchChips.tsx  — contextual query suggestions (copy to clipboard)
    FilePicker.tsx   — folder list UI
  store/
    corpusStore.ts   — Zustand global store
  mockAPI.ts         — mock data for browser preview
```
