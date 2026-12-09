import { useEffect, useState } from 'react'
import { Button } from './components/ui'
import { isConfigured } from './lib/supabase'
import { Board } from './components/Board'
import { CommandPalette } from './components/CommandPalette'
import { CreateTaskModal, GuestDialog, LabelsDialog, TeamDialog } from './components/dialogs'
import { FixturesDialog, MatchStrip } from './components/MatchStrip'
import { SquadView } from './components/SquadView'
import { PageHeader, Sidebar, TopBar } from './components/Shell'
import { BoardSkeleton, LoadError, SetupScreen } from './components/states'
import { TaskDrawer } from './components/TaskDrawer'
import { Toolbar } from './components/Toolbar'
import { ListView, SummaryView } from './components/views'
import { BoardProvider, useBoard } from './state/board'
import { ToastProvider } from './state/toast'
import { UiProvider, useUi } from './state/ui'

export default function App() {
  if (!isConfigured) return <SetupScreen />
  return (
    <ToastProvider>
      <UiProvider>
        <BoardProvider>
          <Layout />
        </BoardProvider>
      </UiProvider>
    </ToastProvider>
  )
}

function EmptyBoardBanner() {
  const { loadDemo } = useBoard()
  const [loading, setLoading] = useState(false)
  return (
    <div className="glass mx-4 mb-3 flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-card px-4 py-3 sm:mx-6">
      <p className="flex-1 text-[13.5px] text-muted">
        Fresh board. Press <span className="font-semibold text-text">C</span> to add a task, or load a sample mid-season board for a club’s
        coaching staff.
      </p>
      <Button
        size="sm"
        variant="primary"
        loading={loading}
        onClick={async () => {
          setLoading(true)
          await loadDemo()
          setLoading(false)
        }}
      >
        Load sample season
      </Button>
    </div>
  )
}

function Layout() {
  const { load, reload, tasks } = useBoard()
  const { view, openCreate, createIn, openTaskId, dialog, paletteOpen } = useUi()

  // "c" opens the create dialog from anywhere that isn't a text field.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) || el.isContentEditable) return
      if (e.key.toLowerCase() === 'c' && load.kind === 'ready' && !createIn && !openTaskId && !dialog && !paletteOpen) {
        e.preventDefault()
        openCreate()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [load.kind, createIn, openTaskId, dialog, paletteOpen, openCreate])

  return (
    <div className="flex h-full flex-col">
      <div className="app-bg" aria-hidden />
      <TopBar />
      <div className="flex min-h-0 flex-1">
        <Sidebar />
        <main className="flex min-w-0 flex-1 flex-col">
          <PageHeader />
          {load.kind === 'loading' && <BoardSkeleton />}
          {load.kind === 'error' && <LoadError message={load.message} anonymousDisabled={load.anonymousDisabled} onRetry={reload} />}
          {load.kind === 'ready' && (
            <>
              {tasks.length > 0 && <MatchStrip />}
              {(view === 'board' || view === 'list') && <Toolbar showGroup={view === 'board'} />}
              {(view === 'summary' || view === 'squad') && <div className="h-4" />}
              {view === 'board' && tasks.length === 0 && <EmptyBoardBanner />}
              {view === 'board' && <Board />}
              {view === 'list' && <ListView />}
              {view === 'summary' && <SummaryView />}
              {view === 'squad' && <SquadView />}
            </>
          )}
        </main>
      </div>
      <TaskDrawer />
      <CreateTaskModal />
      <TeamDialog />
      <LabelsDialog />
      <GuestDialog />
      <FixturesDialog />
      <CommandPalette />
    </div>
  )
}
