import React, { useState } from 'react'
import { useCorpusStore } from '../store/corpusStore'

const CATEGORY_CHIPS: Record<string, string[]> = {
  School:          ['find my notes on', 'show my midterm for', 'find the lab report on', 'open my homework for', 'find the lecture slides on'],
  Work:            ['show the project proposal', 'find the meeting notes from', 'open the quarterly review', 'find the client requirements', 'show the roadmap'],
  Stella:          ['show the Stella demo deck', 'find the Stella poster', 'open the Stella pitch deck', 'find Stella API docs', 'show the Stella changelog'],
  Presentations:   ['find the pitch deck', 'show the symposium poster', 'open the internship presentation', 'find the tech talk slides', 'show the research update'],
  Career:          ['show my latest resume', 'find my cover letter for', 'open my interview prep notes', 'find my LinkedIn draft', 'show my reference list'],
  Personal:        ['find my goals doc', 'show my journal from', 'open my reading list', 'find my budget for', 'show my travel notes'],
  'Tax & Finance': ['find my tax return for', 'show the invoice from', 'find the budget spreadsheet', 'open the expense report', 'show the financial summary'],
  Code:            ['find the training script', 'show the embedding code', 'open the API server file', 'find the data pipeline', 'show the notebook on'],
}

const DEFAULT_CHIPS = [
  'find my latest resume',
  'show the Stella poster',
  'find my school notes',
  'open the pitch deck',
  'show the project proposal',
]

export function SearchChips(): React.ReactElement {
  const { selectedCategory } = useCorpusStore()
  const [flashing, setFlashing] = useState<number | null>(null)
  const [copied, setCopied] = useState<number | null>(null)

  const chips = (selectedCategory && CATEGORY_CHIPS[selectedCategory]) ?? DEFAULT_CHIPS

  async function handleClick(chip: string, idx: number): Promise<void> {
    setFlashing(idx)
    setTimeout(() => setFlashing(null), 600)

    try {
      await navigator.clipboard.writeText(chip)
      setCopied(idx)
      setTimeout(() => setCopied(null), 1800)
    } catch {
      // Clipboard not available (e.g. insecure context) — silent fail
    }
  }

  return (
    <div className="flex items-center gap-3 px-6 py-3 border-t border-border bg-surface overflow-x-auto flex-shrink-0">
      <span className="text-text-hint font-body text-xs whitespace-nowrap flex-shrink-0">
        Try asking
      </span>
      <div className="flex gap-2">
        {chips.map((chip, idx) => (
          <button
            key={chip}
            onClick={() => handleClick(chip, idx)}
            title="Click to copy"
            className={`whitespace-nowrap rounded-chip border px-3 py-1.5 text-xs font-body transition-all duration-200
              ${copied === idx
                ? 'border-accent-green bg-badge-success-bg text-badge-success-text scale-105'
                : flashing === idx
                  ? 'border-accent-blue bg-accent-blue/10 text-accent-blue scale-105'
                  : 'border-border bg-surface text-text-secondary hover:border-text-hint hover:text-text-primary'
              }`}
          >
            {copied === idx ? '✓ copied' : chip}
          </button>
        ))}
      </div>
    </div>
  )
}
