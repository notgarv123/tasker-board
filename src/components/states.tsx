import { CircleAlert, RefreshCw } from 'lucide-react'
import { Logo } from './Shell'
import { Button } from './ui'

/** Placeholder board with the real column layout so nothing jumps when data arrives. */
export function BoardSkeleton() {
  const cards = [3, 2, 1, 2]
  return (
    <div className="flex-1 overflow-hidden px-4 sm:px-6" aria-busy="true" aria-label="Loading board">
      <div className="mb-3 flex gap-2">
        <div className="h-8 w-56 animate-shimmer rounded-md bg-card" />
        <div className="h-8 w-24 animate-shimmer rounded-md bg-card" />
      </div>
      <div className="grid grid-cols-[repeat(4,min(85vw,300px))] gap-3 md:grid-cols-[repeat(4,minmax(260px,1fr))]">
        {cards.map((n, i) => (
          <div key={i} className="glass h-[calc(100dvh-300px)] rounded-2xl border border-line bg-column p-2">
            <div className="mx-1.5 mt-1.5 mb-3 h-4 w-24 animate-shimmer rounded bg-card/70" />
            <div className="space-y-2">
              {Array.from({ length: n }, (_, j) => (
                <div key={j} className="animate-shimmer rounded-lg bg-card p-3.5" style={{ animationDelay: `${(i + j) * 90}ms` }}>
                  <div className="h-3.5 w-4/5 rounded bg-card-hover" />
                  <div className="mt-2 h-3.5 w-1/2 rounded bg-card-hover" />
                  <div className="mt-4 flex justify-between">
                    <div className="h-3 w-12 rounded bg-card-hover" />
                    <div className="size-5 rounded-full bg-card-hover" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export function LoadError({ message, anonymousDisabled, onRetry }: { message: string; anonymousDisabled?: boolean; onRetry: () => void }) {
  return (
    <div className="flex flex-1 items-center justify-center p-6">
      <div className="glass w-full max-w-md rounded-2xl border border-line bg-card p-6">
        <div className="flex items-center gap-2 text-danger">
          <CircleAlert className="size-5" />
          <h2 className="text-base font-semibold text-text">{anonymousDisabled ? 'Guest sign-in is turned off' : 'Couldn’t load your board'}</h2>
        </div>
        {anonymousDisabled ? (
          <p className="mt-3 text-[14px] leading-relaxed text-muted">
            This Supabase project doesn’t allow anonymous sign-ins yet. In the Supabase dashboard go to Authentication → Sign In / Providers and turn on
            “Allow anonymous sign-ins”, then retry.
          </p>
        ) : (
          <p className="mt-3 text-[14px] leading-relaxed text-muted">
            Check your connection and try again. If it keeps happening, the server said: <span className="text-text">{message}</span>
          </p>
        )}
        <Button variant="primary" className="mt-5" onClick={onRetry}>
          <RefreshCw className="size-4" />
          Try again
        </Button>
      </div>
    </div>
  )
}

/** Shown when the env vars are missing, instead of a blank page. */
export function SetupScreen() {
  return (
    <div className="flex min-h-full items-center justify-center p-6">
      <div className="app-bg" aria-hidden />
      <div className="glass w-full max-w-lg rounded-2xl border border-line bg-card p-7">
        <Logo size={36} />
        <h1 className="mt-4 text-xl font-semibold">Connect Supabase to get started</h1>
        <p className="mt-2 text-[14px] leading-relaxed text-muted">
          The app needs two environment variables. Copy <code className="text-text">.env.example</code> to{' '}
          <code className="text-text">.env.local</code>, fill these in from Supabase → Project Settings → API, then restart the dev server.
        </p>
        <pre className="mt-4 overflow-x-auto rounded-lg bg-input p-4 text-[13px] leading-relaxed text-text">
          {`VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-public-anon-key`}
        </pre>
        <p className="mt-4 text-[13px] text-faint">Only the public anon key goes here. Never put the service role key in a frontend app.</p>
      </div>
    </div>
  )
}
