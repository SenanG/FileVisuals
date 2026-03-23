import { app, BrowserWindow, ipcMain, dialog } from 'electron'
import path from 'path'
import fs from 'fs'
import { spawn, ChildProcess } from 'child_process'
import { scanDirectories, estimateFileCount } from './ipc/scanner'
import { extractText } from './ipc/extractor'
import { categorizeFile, CATEGORIES } from './ipc/categorizer'
import { generateDescription, initOllama } from './ipc/describer'
import {
  createSession,
  insertFiles,
  getFilesForSession,
  updateFileExtraction,
  updateFileCategory,
  upsertCategory,
  getCategoriesForSession,
  getCategoryFilesForSession,
} from './ipc/db'

let mainWindow: BrowserWindow | null = null
let ollamaProcess: ChildProcess | null = null

// ─── Ollama lifecycle ─────────────────────────────────────────────────────────

async function startOllama(): Promise<void> {
  // Check if already running
  try {
    const { Ollama } = require('ollama')
    const client = new Ollama({ host: 'http://localhost:11434' })
    await client.list()
    console.log('[Ollama] Already running')
    await initOllama()
    return
  } catch {
    // Not running yet — try to start it
  }

  const ollamaPath = process.platform === 'darwin'
    ? '/usr/local/bin/ollama'
    : process.platform === 'win32' ? 'ollama' : 'ollama'

  try {
    ollamaProcess = spawn(ollamaPath, ['serve'], {
      detached: false,
      stdio: 'ignore',
    })
    ollamaProcess.unref()

    // Wait up to 5s for Ollama to be ready
    const { Ollama } = require('ollama')
    const client = new Ollama({ host: 'http://localhost:11434' })
    for (let i = 0; i < 10; i++) {
      await new Promise((r) => setTimeout(r, 500))
      try {
        await client.list()
        console.log('[Ollama] Started successfully')
        await initOllama()
        return
      } catch { /* still starting */ }
    }
    console.log('[Ollama] Timed out waiting for start')
  } catch (err) {
    console.log('[Ollama] Could not start:', err)
  }
}

app.whenReady().then(async () => {
  // Start Ollama in background (non-blocking)
  startOllama().catch(() => {})
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    trafficLightPosition: { x: 16, y: 14 },
    backgroundColor: '#F3F1EC',
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: app.isPackaged,
    },
    show: false,
  })

  // Load app
  if (!app.isPackaged && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'))
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show()
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}


app.on('window-all-closed', () => {
  if (ollamaProcess) {
    ollamaProcess.kill()
    ollamaProcess = null
  }
  if (process.platform !== 'darwin') app.quit()
})

// ─── IPC Handlers ────────────────────────────────────────────────────────────

ipcMain.handle('corpus:selectFolders', async () => {
  console.log('[IPC] selectFolders called, mainWindow:', !!mainWindow)
  if (!mainWindow) return []
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory', 'multiSelections'],
    title: 'Select folders to include in corpus',
  })
  console.log('[IPC] selectFolders result:', result)
  return result.canceled ? [] : result.filePaths
})

ipcMain.handle('corpus:estimateCount', async (_event, dirs: string[]) => {
  return estimateFileCount(dirs)
})

ipcMain.handle('corpus:scanFolders', async (_event, dirs: string[]) => {
  const sessionId = createSession('scan-' + Date.now())
  const { files, truncated } = scanDirectories(dirs)

  const dbFileData = files.map((f) => ({
    full_path: f.full_path,
    extension: f.extension,
    size_bytes: f.size_bytes,
    modified_at: f.modified_at,
  }))

  const ids = insertFiles(sessionId, dbFileData)

  const enriched = files.map((f, i) => ({
    id: ids[i],
    session_id: sessionId,
    full_path: f.full_path,
    extension: f.extension,
    size_bytes: f.size_bytes,
    modified_at: f.modified_at,
    included: 1,
    extraction_status: 'pending',
    extracted_text: null,
    description: null,
    category: null,
    category_scores: null,
    filename: f.filename,
    parent_dir: f.parent_dir,
    is_sensitive: f.is_sensitive,
  }))

  return { sessionId, files: enriched, truncated }
})

ipcMain.handle('corpus:processCorpus', async (event, sessionId: number, fileIds: number[]) => {
  try {
  const allFiles = getFilesForSession(sessionId)
  const selectedFiles = allFiles.filter((f) => fileIds.includes(f.id))

  const total = selectedFiles.length
  let processed = 0

  const BATCH_SIZE = 10

  // Phase 1: Extraction
  for (let i = 0; i < selectedFiles.length; i += BATCH_SIZE) {
    const batch = selectedFiles.slice(i, i + BATCH_SIZE)

    await Promise.all(
      batch.map(async (file) => {
        const result = await extractText(file.full_path, file.extension)
        updateFileExtraction(file.id, result.status, result.text)
        processed++
      })
    )

    const progress = Math.round((processed / total) * 50) // first 50%
    event.sender.send('corpus:progress', {
      step: 'Extracting text',
      progress,
      detail: `${processed}/${total} files`,
    })
  }

  // Phase 2: Categorization + description
  const updatedFiles = getFilesForSession(sessionId)
  const selectedUpdated = updatedFiles.filter((f) => fileIds.includes(f.id))

  processed = 0
  for (let i = 0; i < selectedUpdated.length; i += BATCH_SIZE) {
    const batch = selectedUpdated.slice(i, i + BATCH_SIZE)
    await Promise.all(
      batch.map(async (file) => {
        const { category, scores } = categorizeFile(
          file.full_path,
          file.extension,
          file.extracted_text
        )
        const description = await generateDescription(
          category, file.extension, file.extracted_text, file.full_path
        )
        updateFileCategory(file.id, category, JSON.stringify(scores), description)
        processed++
      })
    )
    const progress = 50 + Math.round((processed / selectedUpdated.length) * 40)
    event.sender.send('corpus:progress', {
      step: 'Categorizing files',
      progress,
      detail: `${processed}/${selectedUpdated.length} files`,
    })
  }

  // Phase 3: Aggregate categories
  const finalFiles = getFilesForSession(sessionId)
  const includedFinal = finalFiles.filter((f) => fileIds.includes(f.id))

  const byCategory: Record<string, typeof includedFinal> = {}
  for (const cat of CATEGORIES) byCategory[cat] = []
  for (const file of includedFinal) {
    const cat = file.category ?? 'Other'
    if (!byCategory[cat]) byCategory[cat] = []
    byCategory[cat].push(file)
  }

  for (const [cat, catFiles] of Object.entries(byCategory)) {
    if (catFiles.length === 0) continue

    const extCounts: Record<string, number> = {}
    for (const f of catFiles) {
      extCounts[f.extension] = (extCounts[f.extension] ?? 0) + 1
    }
    const total = catFiles.length
    const breakdown: Record<string, { count: number; pct: number }> = {}
    Object.entries(extCounts)
      .sort(([, a], [, b]) => b - a)
      .forEach(([ext, count]) => {
        breakdown[ext] = { count, pct: Math.round((count / total) * 100) }
      })

    upsertCategory(sessionId, cat, catFiles.length, JSON.stringify(breakdown))
  }

  event.sender.send('corpus:progress', {
    step: 'Done',
    progress: 100,
    detail: `${total} files processed`,
  })
  } catch (err) {
    console.error('[processCorpus] Error:', err)
    try {
      event.sender.send('corpus:progress', {
        step: 'Error',
        progress: -1,
        detail: String(err),
      })
    } catch { /* window may be closed */ }
    throw err
  }
})

ipcMain.handle('corpus:getCategories', async (_event, sessionId: number) => {
  return getCategoriesForSession(sessionId)
})

ipcMain.handle('corpus:getCategoryFiles', async (_event, sessionId: number, category: string, publicSafe: boolean) => {
  return getCategoryFilesForSession(sessionId, category, publicSafe)
})

// Error logging
const logFile = path.join(app.getPath('userData'), 'errors.log')
function logError(msg: string): void {
  try {
    fs.appendFileSync(logFile, `[${new Date().toISOString()}] ${msg}\n`)
  } catch { /* ignore */ }
}

process.on('uncaughtException', (err) => {
  logError(`Uncaught: ${err.message}`)
})
