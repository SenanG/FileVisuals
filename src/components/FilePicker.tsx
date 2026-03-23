import React from 'react'
import { useCorpusStore } from '../store/corpusStore'

interface FilePickerProps {
  onScan: () => void
  estimatedCount: number
}

export function FilePicker({ onScan, estimatedCount }: FilePickerProps): React.ReactElement {
  const { selectedFolders, addFolder, removeFolder } = useCorpusStore()

  async function handleAddFolder(): Promise<void> {
    const paths = await window.corpusAPI.selectFolders()
    paths.forEach((p) => addFolder(p))
  }

  const canScan = selectedFolders.length > 0

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-text-primary tracking-tight">
          Choose folders to include
        </h1>
        <p className="mt-1 text-text-secondary font-body text-sm">
          Select one or more folders. Only supported file types will be included.
        </p>
      </div>

      {/* Folder list */}
      <div className="flex flex-col gap-2 min-h-[80px]">
        {selectedFolders.length === 0 ? (
          <div className="rounded-card border border-dashed border-border bg-surface-subtle px-5 py-8 text-center">
            <p className="text-text-hint font-body text-sm">No folders selected yet</p>
          </div>
        ) : (
          selectedFolders.map((folder) => (
            <div
              key={folder}
              className="flex items-center justify-between rounded-card border border-border bg-surface px-4 py-3 shadow-card"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="text-text-secondary text-sm">📁</span>
                <span className="font-mono text-xs text-text-primary truncate">{folder}</span>
              </div>
              <button
                onClick={() => removeFolder(folder)}
                className="ml-3 flex-shrink-0 text-text-hint hover:text-text-secondary transition-colors text-sm font-body"
                aria-label="Remove folder"
              >
                ×
              </button>
            </div>
          ))
        )}
      </div>

      {/* Add folder button */}
      <button
        onClick={handleAddFolder}
        className="self-start flex items-center gap-2 rounded-chip border border-border bg-surface px-4 py-2 text-sm font-body text-text-primary hover:bg-surface-subtle transition-colors shadow-card"
      >
        <span className="text-accent-green font-bold text-base leading-none">+</span>
        Add Folder
      </button>

      {/* Scan button */}
      <div className="flex items-center gap-4 mt-2">
        <button
          onClick={onScan}
          disabled={!canScan}
          className={`flex items-center gap-2 rounded-chip px-5 py-2.5 text-sm font-body font-medium transition-all
            ${canScan
              ? 'bg-text-primary text-bg hover:opacity-90 cursor-pointer shadow-card'
              : 'bg-border text-text-hint cursor-not-allowed'
            }`}
        >
          Scan Selected Folders
          <span className="opacity-60">→</span>
        </button>
        {estimatedCount > 0 && (
          <span className="text-text-secondary text-sm font-body">
            ~{estimatedCount.toLocaleString()} files found
          </span>
        )}
      </div>
    </div>
  )
}
