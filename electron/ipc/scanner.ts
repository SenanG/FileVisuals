import fs from 'fs'
import path from 'path'

const ALLOWED_EXTENSIONS = new Set([
  '.pdf', '.docx', '.doc', '.txt', '.md',
  '.pptx', '.ppt', '.xlsx', '.xls', '.xlsm', '.csv'
])

const SKIP_DIRS = new Set([
  'node_modules', '.git', '__pycache__', '.DS_Store',
  'dist', 'build', '.next', '.nuxt', 'venv', '.venv',
  'env', '.env', '.tox', 'coverage', '.cache'
])

const SENSITIVE_PATTERNS = ['password', 'private', 'ssn', 'secret', 'credential', 'token', 'api_key', 'apikey']

export interface DiscoveredFile {
  full_path: string
  extension: string
  size_bytes: number
  modified_at: string
  filename: string
  parent_dir: string
  is_sensitive: boolean
}

export interface ScanResult {
  files: DiscoveredFile[]
  truncated: boolean
  total_found: number
}

const MAX_FILES = 2000

export function scanDirectories(dirs: string[]): ScanResult {
  const results: DiscoveredFile[] = []
  let truncated = false
  let totalFound = 0

  function walk(dirPath: string): void {
    if (results.length >= MAX_FILES) {
      truncated = true
      return
    }

    let entries: fs.Dirent[]
    try {
      entries = fs.readdirSync(dirPath, { withFileTypes: true })
    } catch {
      return
    }

    for (const entry of entries) {
      if (results.length >= MAX_FILES) {
        truncated = true
        return
      }

      // Skip hidden files/dirs and known skip dirs
      if (entry.name.startsWith('.')) continue
      if (SKIP_DIRS.has(entry.name)) continue

      const fullPath = path.join(dirPath, entry.name)

      if (entry.isDirectory()) {
        walk(fullPath)
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase()
        if (!ALLOWED_EXTENSIONS.has(ext)) continue

        let stat: fs.Stats
        try {
          stat = fs.statSync(fullPath)
        } catch {
          continue
        }

        totalFound++

        const nameLower = entry.name.toLowerCase()
        const isSensitive = SENSITIVE_PATTERNS.some((p) => nameLower.includes(p))

        results.push({
          full_path: fullPath,
          extension: ext,
          size_bytes: stat.size,
          modified_at: stat.mtime.toISOString(),
          filename: entry.name,
          parent_dir: dirPath,
          is_sensitive: isSensitive,
        })
      }
    }
  }

  for (const dir of dirs) {
    if (fs.existsSync(dir)) {
      walk(dir)
    }
  }

  return { files: results, truncated, total_found: totalFound }
}

export function estimateFileCount(dirs: string[]): number {
  let count = 0

  function walk(dirPath: string, depth: number): void {
    if (depth > 5) return
    let entries: fs.Dirent[]
    try {
      entries = fs.readdirSync(dirPath, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue
      if (SKIP_DIRS.has(entry.name)) continue
      if (entry.isDirectory()) {
        walk(path.join(dirPath, entry.name), depth + 1)
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase()
        if (ALLOWED_EXTENSIONS.has(ext)) count++
      }
    }
  }

  for (const dir of dirs) {
    if (fs.existsSync(dir)) walk(dir, 0)
  }
  return count
}
