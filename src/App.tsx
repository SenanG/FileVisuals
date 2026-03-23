import React, { useState, useEffect } from 'react'
import { SetupView } from './views/SetupView'
import { OverviewView } from './views/OverviewView'
import { useCorpusStore } from './store/corpusStore'

type AppView = 'setup' | 'overview'

export default function App(): React.ReactElement {
  const [view, setView] = useState<AppView>('setup')
  const { reset } = useCorpusStore()

  function handleSetupComplete(): void {
    setView('overview')
  }

  function handleReset(): void {
    reset()
    setView('setup')
  }

  return (
    <div
      className="h-screen w-screen flex flex-col overflow-hidden bg-bg font-body text-text-primary"
      style={{ borderRadius: '13px' }}
    >
      {view === 'setup' ? (
        <SetupView onComplete={handleSetupComplete} />
      ) : (
        <OverviewView onReset={handleReset} />
      )}
    </div>
  )
}
