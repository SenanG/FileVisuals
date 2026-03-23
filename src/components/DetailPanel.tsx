import React, { useMemo } from 'react'
import { useCorpusStore } from '../store/corpusStore'
import type { TypeBreakdown } from '../types'

const CATEGORY_DESCRIPTIONS: Record<string, string> = {
  School:          'Course materials, assignments, lab reports, and lecture notes from academic work.',
  'Tax & Finance': 'Receipts, invoices, tax documents, and financial records.',
  Career:          'Resumes, cover letters, and job application materials.',
  Stella:          'Project files, demos, posters, and materials related to the Stella product.',
  Presentations:   'Slide decks, pitch presentations, and poster documents.',
  Personal:        'Personal notes, journals, planning documents, and private files.',
  Work:            'Professional documents, reports, proposals, and business files.',
  Other:           'Files that did not match a specific category.',
}

const EXTENSION_LABELS: Record<string, string> = {
  '.pdf': 'PDF', '.docx': 'DOCX', '.doc': 'DOC', '.txt': 'TXT', '.md': 'MD',
  '.pptx': 'PPTX', '.ppt': 'PPT', '.xlsx': 'XLSX', '.xls': 'XLS', '.xlsm': 'XLSM', '.csv': 'CSV',
}

export function DetailPanel(): React.ReactElement {
  const { selectedCategory, categories, categoryFiles, publicSafeMode } = useCorpusStore()

  const category = useMemo(
    () => categories.find((c) => c.name === selectedCategory),
    [categories, selectedCategory]
  )

  const typeBreakdown: TypeBreakdown = useMemo(() => {
    if (!category?.type_breakdown) return {}
    try { return JSON.parse(category.type_breakdown) } catch { return {} }
  }, [category])

  const topExtensions = useMemo(() =>
    Object.entries(typeBreakdown)
      .sort(([, a], [, b]) => b.count - a.count)
      .slice(0, 3),
    [typeBreakdown]
  )

  const maxPct = topExtensions[0]?.[1]?.pct ?? 1

  const descriptions = useMemo(
    () => categoryFiles.filter((f) => f.description),
    [categoryFiles]
  )

  if (!selectedCategory || !category) {
    return (
      <div className="flex flex-col h-full items-center justify-center gap-3 p-6">
        <div className="text-3xl opacity-30">◎</div>
        <p className="text-text-hint font-body text-sm text-center leading-relaxed">
          Click a bubble to<br />explore that category
        </p>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full overflow-y-auto">
      <div className="p-6 flex flex-col gap-5">
        {/* Category name + count */}
        <div>
          <h2 className="font-display text-xl font-bold text-text-primary">{selectedCategory}</h2>
          <div className="flex items-baseline gap-1.5 mt-1">
            <span className="font-display text-4xl font-bold text-text-primary">
              {category.file_count.toLocaleString()}
            </span>
            <span className="text-text-secondary font-body text-sm">files</span>
          </div>
        </div>

        <div className="h-px bg-border" />

        {/* Category description */}
        <div>
          <h3 className="font-body text-xs font-medium text-text-hint uppercase tracking-widest mb-2">
            In this category
          </h3>
          <p className="font-body text-sm text-text-secondary leading-relaxed">
            {CATEGORY_DESCRIPTIONS[selectedCategory] ?? ''}
          </p>
        </div>

        {/* File types mini bar chart */}
        {topExtensions.length > 0 && (
          <div>
            <h3 className="font-body text-xs font-medium text-text-hint uppercase tracking-widest mb-3">
              File types
            </h3>
            <div className="flex flex-col gap-2">
              {topExtensions.map(([ext, data]) => (
                <div key={ext} className="flex items-center gap-2">
                  <span className="font-mono text-xs text-text-secondary w-12 flex-shrink-0">
                    {EXTENSION_LABELS[ext] ?? ext.replace('.', '').toUpperCase()}
                  </span>
                  <div className="flex-1 h-1.5 bg-surface-subtle rounded-full overflow-hidden">
                    <div
                      className="h-full bg-accent-blue/50 rounded-full transition-all duration-500"
                      style={{ width: `${(data.pct / maxPct) * 100}%` }}
                    />
                  </div>
                  <span className="text-text-hint text-xs w-8 text-right flex-shrink-0">
                    {data.pct}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Anonymous descriptions */}
        {descriptions.length > 0 && (
          <div>
            <h3 className="font-body text-xs font-medium text-text-hint uppercase tracking-widest mb-3">
              What's in here
            </h3>
            <div className="flex flex-col gap-2">
              {descriptions.map((file) => (
                <div
                  key={file.id}
                  className="rounded-card border border-border bg-surface p-3 shadow-card"
                >
                  <p className="font-body text-xs text-text-secondary leading-relaxed">
                    {file.description}
                  </p>
                  {!publicSafeMode && file.full_path && (
                    <p className="font-mono text-xs text-text-hint mt-1 truncate">
                      {file.full_path.split('/').pop()}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
