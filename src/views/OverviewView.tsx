import React, { useEffect, useRef, useState, useCallback } from 'react'
import { useCorpusStore } from '../store/corpusStore'
import { BubbleChart } from '../components/BubbleChart'
import { DetailPanel } from '../components/DetailPanel'
import { SearchChips } from '../components/SearchChips'
import type { BubbleData } from '../types'

interface OverviewViewProps {
  onReset: () => void
}

export function OverviewView({ onReset }: OverviewViewProps): React.ReactElement {
  const {
    categories,
    selectedCategory,
    categoryFiles,
    publicSafeMode,
    currentSessionId,
    selectCategory,
    setCategoryFiles,
    setCategories,
    togglePublicSafeMode,
  } = useCorpusStore()

  const containerRef = useRef<HTMLDivElement>(null)
  const [chartDims, setChartDims] = useState({ width: 0, height: 0 })
  const [showPresenterTools, setShowPresenterTools] = useState(false)

  const totalFiles = categories.reduce((sum, c) => sum + c.file_count, 0)
  const categoryCount = categories.length

  // Load categories on mount if store is empty (e.g. after hot reload)
  useEffect(() => {
    if (categories.length === 0 && currentSessionId) {
      window.corpusAPI.getCategories(currentSessionId).then(setCategories)
    }
  }, [currentSessionId])

  // Measure available chart area
  useEffect(() => {
    const measure = (): void => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect()
        setChartDims({ width: rect.width, height: rect.height })
      }
    }
    measure()
    let timer: ReturnType<typeof setTimeout>
    const observer = new ResizeObserver(() => {
      clearTimeout(timer)
      timer = setTimeout(measure, 300)
    })
    if (containerRef.current) observer.observe(containerRef.current)
    return () => {
      observer.disconnect()
      clearTimeout(timer)
    }
  }, [])

  // Load category files when selection changes
  useEffect(() => {
    if (!selectedCategory || !currentSessionId) { setCategoryFiles([]); return }
    window.corpusAPI
      .getCategoryFiles(currentSessionId, selectedCategory, publicSafeMode)
      .then(setCategoryFiles)
  }, [selectedCategory, currentSessionId, publicSafeMode])

  // Keyboard shortcut for public safe mode toggle
  useEffect(() => {
    function handleKey(e: KeyboardEvent): void {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key === 'P') {
        e.preventDefault()
        togglePublicSafeMode()
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [togglePublicSafeMode])

  const bubbleData: BubbleData[] = categories.map((c) => {
    let typeBreakdown = {}
    try { typeBreakdown = JSON.parse(c.type_breakdown) } catch { /* ignore */ }
    return { name: c.name, fileCount: c.file_count, typeBreakdown }
  })

  return (
    <div className="flex flex-col h-full bg-bg">
      {/* Header */}
      <div
        className="flex items-center justify-between px-6 flex-shrink-0 border-b border-border bg-surface"
        style={{ paddingTop: '14px', paddingBottom: '10px', WebkitAppRegion: 'drag' } as React.CSSProperties}
      >
        <div style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
          <h1 className="font-display text-base font-bold text-text-primary leading-tight">
            Searchable Corpus Overview
          </h1>
          <p className="text-text-hint font-body text-xs mt-0.5">
            Files grouped locally by category
          </p>
        </div>

        <div className="flex items-center gap-4" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
          <div className="text-right">
            <span className="font-display text-xl font-bold text-text-primary">
              {totalFiles.toLocaleString()}
            </span>
            <span className="text-text-secondary font-body text-xs ml-1">
              files across {categoryCount} categories
            </span>
          </div>

          <div className="flex items-center gap-1.5 rounded-chip bg-badge-success-bg border border-badge-success-text/20 px-2.5 py-1">
            <span className="w-1.5 h-1.5 rounded-full bg-badge-success-text flex-shrink-0" />
            <span className="text-badge-success-text font-body text-xs font-medium">Local only</span>
          </div>

          {/* Presenter tools trigger */}
          <button
            onClick={() => setShowPresenterTools((v) => !v)}
            className="text-text-hint hover:text-text-secondary transition-colors p-1 rounded"
            aria-label="Presenter tools"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <circle cx="8" cy="8" r="1.5" fill="currentColor" />
              <circle cx="3" cy="8" r="1.5" fill="currentColor" />
              <circle cx="13" cy="8" r="1.5" fill="currentColor" />
            </svg>
          </button>
        </div>
      </div>

      {/* Presenter toolbar (hover reveal) */}
      {showPresenterTools && (
        <div className="flex items-center gap-3 px-6 py-2 border-b border-border bg-surface-subtle text-xs font-body">
          <span className="text-text-hint">Presenter:</span>
          <button onClick={onReset} className="text-text-secondary hover:text-text-primary transition-colors">
            Re-scan
          </button>
          <span className="text-border">·</span>
          <button onClick={onReset} className="text-text-secondary hover:text-text-primary transition-colors">
            Change Selection
          </button>
          <span className="text-border">·</span>
          <button
            onClick={togglePublicSafeMode}
            className={`transition-colors ${publicSafeMode ? 'text-accent-green' : 'text-amber-600'}`}
          >
            {publicSafeMode ? '🔒 Public Safe ON' : '🔓 Public Safe OFF'}
          </button>
          <span className="text-text-hint ml-auto">⌘⇧P to toggle</span>
        </div>
      )}

      {/* Main content */}
      <div className="flex flex-1 min-h-0">
        {/* Bubble chart area */}
        <div ref={containerRef} className="flex-1 relative overflow-hidden">
          {chartDims.width > 0 && (
            <BubbleChart
              data={bubbleData}
              selectedCategory={selectedCategory}
              onSelect={selectCategory}
              width={chartDims.width}
              height={chartDims.height}
            />
          )}
        </div>

        {/* Detail panel */}
        <div className="w-64 flex-shrink-0 border-l border-border bg-surface overflow-hidden">
          <DetailPanel />
        </div>
      </div>

      {/* Search chips */}
      <SearchChips />
    </div>
  )
}
