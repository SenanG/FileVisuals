import React, { useState, useEffect, useMemo } from 'react'
import { useCorpusStore } from '../store/corpusStore'
import { FilePicker } from '../components/FilePicker'
import type { FileRecord } from '../types'

interface SetupViewProps {
  onComplete: () => void
}

type Step = 'select' | 'review'

const EXTENSION_LABELS: Record<string, string> = {
  '.pdf': 'PDF', '.docx': 'DOCX', '.doc': 'DOC', '.txt': 'TXT', '.md': 'MD',
  '.pptx': 'PPTX', '.ppt': 'PPT', '.xlsx': 'XLSX', '.xls': 'XLS', '.xlsm': 'XLSM', '.csv': 'CSV',
}

const SENSITIVE_PATTERNS = ['password', 'private', 'ssn', 'secret', 'credential', 'token', 'api_key', 'apikey']

function isSensitive(filename: string): boolean {
  const lower = filename.toLowerCase()
  return SENSITIVE_PATTERNS.some((p) => lower.includes(p))
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function getFilename(fullPath: string): string {
  return fullPath.split('/').pop() ?? fullPath.split('\\').pop() ?? fullPath
}

function getParentDir(fullPath: string): string {
  const parts = fullPath.replace(/\\/g, '/').split('/')
  parts.pop()
  return parts.join('/') || '/'
}

export function SetupView({ onComplete }: SetupViewProps): React.ReactElement {
  const {
    selectedFolders,
    discoveredFiles,
    includedFileIds,
    currentSessionId,
    processingStatus,
    processingProgress,
    processingStep,
    setDiscoveredFiles,
    setCurrentSessionId,
    toggleFileInclusion,
    setAllFolderInclusion,
    setProcessingStatus,
    setCategories,
  } = useCorpusStore()

  const [step, setStep] = useState<Step>('select')
  const [estimatedCount, setEstimatedCount] = useState(0)
  const [scanning, setScanning] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [activeExtensions, setActiveExtensions] = useState<Set<string>>(new Set())
  const [collapsedFolders, setCollapsedFolders] = useState<Set<string>>(new Set())
  const [truncatedWarning, setTruncatedWarning] = useState(false)

  // Estimate count when folders change
  useEffect(() => {
    if (selectedFolders.length === 0) { setEstimatedCount(0); return }
    window.corpusAPI.estimateCount(selectedFolders).then(setEstimatedCount)
  }, [selectedFolders])

  async function handleScan(): Promise<void> {
    setScanning(true)
    try {
      const result = await window.corpusAPI.scanFolders(selectedFolders) as any
      setCurrentSessionId(result.sessionId)
      setDiscoveredFiles(result.files)
      if (result.truncated) setTruncatedWarning(true)
      setStep('review')
    } finally {
      setScanning(false)
    }
  }

  async function handleProcess(): Promise<void> {
    if (!currentSessionId) return
    setProcessingStatus('extracting', 0, 'Starting...')

    const removeListener = window.corpusAPI.onProgress((event) => {
      setProcessingStatus(
        event.progress < 100 ? 'extracting' : 'done',
        event.progress,
        event.step
      )
    })

    try {
      await window.corpusAPI.processCorpus(currentSessionId, Array.from(includedFileIds))
      // Load categories into store before navigating
      const cats = await window.corpusAPI.getCategories(currentSessionId)
      setCategories(cats)
      setProcessingStatus('done', 100, 'Done')
      onComplete()
    } catch {
      setProcessingStatus('error', 0, 'Error during processing')
    } finally {
      removeListener()
    }
  }

  // Group files by parent directory
  const filesByFolder = useMemo(() => {
    const groups: Record<string, FileRecord[]> = {}
    for (const file of discoveredFiles) {
      const dir = file.parent_dir ?? getParentDir(file.full_path)
      if (!groups[dir]) groups[dir] = []
      groups[dir].push(file)
    }
    return groups
  }, [discoveredFiles])

  // All unique extensions
  const allExtensions = useMemo(() => {
    const exts = new Set<string>()
    discoveredFiles.forEach((f) => exts.add(f.extension))
    return Array.from(exts).sort()
  }, [discoveredFiles])

  // Filtered files
  const filteredFiles = useMemo(() => {
    return discoveredFiles.filter((f) => {
      const filename = f.filename ?? getFilename(f.full_path)
      const matchesSearch = !searchQuery || filename.toLowerCase().includes(searchQuery.toLowerCase())
      const matchesExt = activeExtensions.size === 0 || activeExtensions.has(f.extension)
      return matchesSearch && matchesExt
    })
  }, [discoveredFiles, searchQuery, activeExtensions])

  const filteredByFolder = useMemo(() => {
    const groups: Record<string, FileRecord[]> = {}
    for (const file of filteredFiles) {
      const dir = file.parent_dir ?? getParentDir(file.full_path)
      if (!groups[dir]) groups[dir] = []
      groups[dir].push(file)
    }
    return groups
  }, [filteredFiles])

  const selectedCount = includedFileIds.size

  const isProcessing = processingStatus === 'extracting' || processingStatus === 'categorizing'

  if (step === 'select') {
    return (
      <div className="flex flex-col h-full">
        <div className="flex-1 flex items-center justify-center p-10">
          <div className="w-full max-w-lg">
            {scanning ? (
              <div className="text-center">
                <div className="text-text-secondary font-body text-sm animate-pulse">Scanning folders...</div>
              </div>
            ) : (
              <FilePicker onScan={handleScan} estimatedCount={estimatedCount} />
            )}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-8 pt-8 pb-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-text-primary">Review files</h1>
          <p className="text-text-secondary font-body text-sm mt-0.5">
            {selectedCount.toLocaleString()} files selected
            {truncatedWarning && (
              <span className="ml-2 text-amber-600 text-xs">⚠ Capped at 2,000 files</span>
            )}
          </p>
        </div>
        <button
          onClick={() => setStep('select')}
          className="text-text-secondary hover:text-text-primary font-body text-sm transition-colors"
        >
          ← Back
        </button>
      </div>

      {/* Filters */}
      <div className="px-8 pb-3 flex items-center gap-3 flex-wrap">
        <input
          type="text"
          placeholder="Filter by filename…"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="rounded-chip border border-border bg-surface px-3 py-1.5 text-sm font-body text-text-primary placeholder:text-text-hint focus:outline-none focus:ring-1 focus:ring-accent-blue/40 w-48"
        />
        <div className="flex gap-1.5 flex-wrap">
          {allExtensions.map((ext) => {
            const active = activeExtensions.has(ext)
            return (
              <button
                key={ext}
                onClick={() => {
                  setActiveExtensions((prev) => {
                    const next = new Set(prev)
                    if (next.has(ext)) next.delete(ext)
                    else next.add(ext)
                    return next
                  })
                }}
                className={`rounded-chip px-2.5 py-1 text-xs font-mono transition-colors
                  ${active
                    ? 'bg-text-primary text-bg'
                    : 'border border-border bg-surface text-text-secondary hover:bg-surface-subtle'
                  }`}
              >
                {EXTENSION_LABELS[ext] ?? ext.replace('.', '').toUpperCase()}
              </button>
            )
          })}
        </div>
      </div>

      {/* File list */}
      <div className="flex-1 overflow-y-auto px-8 pb-4">
        {discoveredFiles.length < 5 && (
          <div className="mb-4 rounded-card border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-body text-amber-800">
            Add more files for a better overview. At least 5 files are recommended.
          </div>
        )}

        {Object.entries(filteredByFolder).map(([folder, files]) => {
          const folderFileIds = files.map((f) => f.id)
          const allSelected = folderFileIds.every((id) => includedFileIds.has(id))
          const isCollapsed = collapsedFolders.has(folder)

          return (
            <div key={folder} className="mb-3">
              {/* Folder header */}
              <div className="flex items-center gap-2 py-2 border-b border-border">
                <button
                  onClick={() =>
                    setCollapsedFolders((prev) => {
                      const next = new Set(prev)
                      if (next.has(folder)) next.delete(folder)
                      else next.add(folder)
                      return next
                    })
                  }
                  className="text-text-hint text-xs w-4"
                >
                  {isCollapsed ? '▶' : '▼'}
                </button>
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={(e) => setAllFolderInclusion(folderFileIds, e.target.checked)}
                  className="w-3.5 h-3.5 rounded"
                />
                <span className="font-mono text-xs text-text-secondary truncate flex-1">{folder}</span>
                <span className="text-text-hint text-xs">{files.length} files</span>
              </div>

              {/* Files */}
              {!isCollapsed && (
                <div className="divide-y divide-border">
                  {files.map((file) => {
                    const filename = file.filename ?? getFilename(file.full_path)
                    const isIncluded = includedFileIds.has(file.id)
                    const sensitive = isSensitive(filename)
                    const ext = file.extension

                    return (
                      <div
                        key={file.id}
                        className={`flex items-center gap-3 py-2 px-2 transition-colors
                          ${isIncluded ? '' : 'opacity-40'}`}
                      >
                        <input
                          type="checkbox"
                          checked={isIncluded}
                          onChange={() => toggleFileInclusion(file.id)}
                          className="w-3.5 h-3.5 rounded flex-shrink-0"
                        />
                        <span className="text-base flex-shrink-0">
                          {ext === '.pdf' ? '📄'
                           : ['.pptx','.ppt'].includes(ext) ? '📊'
                           : ['.docx','.doc'].includes(ext) ? '📝'
                           : ['.xlsx','.xls','.xlsm','.csv'].includes(ext) ? '📋'
                           : '📄'}
                        </span>
                        <span className="font-body text-sm text-text-primary truncate flex-1">{filename}</span>
                        {sensitive && (
                          <span className="text-xs bg-red-50 text-red-600 border border-red-200 rounded-chip px-2 py-0.5 flex-shrink-0">
                            sensitive
                          </span>
                        )}
                        <span className="font-mono text-xs bg-surface-subtle border border-border rounded-chip px-2 py-0.5 flex-shrink-0">
                          {(EXTENSION_LABELS[ext] ?? ext.replace('.', '').toUpperCase())}
                        </span>
                        <span className="text-text-hint text-xs flex-shrink-0 w-14 text-right">
                          {formatSize(file.size_bytes)}
                        </span>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
      </div>

      {/* Process button + progress */}
      <div className="px-8 py-5 border-t border-border bg-surface">
        {isProcessing ? (
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-sm font-body">
              <span className="text-text-secondary">{processingStep}</span>
              <span className="text-text-hint">{processingProgress}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-surface-subtle overflow-hidden">
              <div
                className="h-full bg-accent-green rounded-full transition-all duration-300"
                style={{ width: `${processingProgress}%` }}
              />
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between">
            <span className="text-text-secondary font-body text-sm">
              {selectedCount.toLocaleString()} files will be processed
            </span>
            <button
              onClick={handleProcess}
              disabled={selectedCount === 0}
              className={`flex items-center gap-2 rounded-chip px-5 py-2.5 text-sm font-body font-medium transition-all
                ${selectedCount > 0
                  ? 'bg-accent-green text-white hover:opacity-90 cursor-pointer shadow-card'
                  : 'bg-border text-text-hint cursor-not-allowed'
                }`}
            >
              Generate Overview
              <span className="opacity-80">→</span>
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
