import { CircleCheck, CircleAlert, X } from 'lucide-react'
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react'

type ToastKind = 'success' | 'error'
interface Toast {
  id: number
  kind: ToastKind
  text: string
  action?: { label: string; run: () => void }
}

interface ToastApi {
  success: (text: string, action?: Toast['action'], durationMs?: number) => void
  error: (text: string, action?: Toast['action']) => void
}

const ToastContext = createContext<ToastApi | null>(null)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const nextId = useRef(1)

  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), [])

  const push = useCallback(
    (kind: ToastKind, text: string, action?: Toast['action'], durationMs?: number) => {
      const id = nextId.current++
      setToasts((t) => [...t.slice(-3), { id, kind, text, action }])
      setTimeout(() => dismiss(id), durationMs ?? (kind === 'error' ? 6000 : action ? 5000 : 3500))
    },
    [dismiss],
  )

  const api = useMemo<ToastApi>(
    () => ({
      success: (text, action, durationMs) => push('success', text, action, durationMs),
      error: (text, action) => push('error', text, action),
    }),
    [push],
  )

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-4 z-[100] flex flex-col items-center gap-2 px-4 sm:items-start sm:pl-6"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role={t.kind === 'error' ? 'alert' : 'status'}
            className="pointer-events-auto flex w-full max-w-sm glass animate-toast items-start gap-3 rounded-xl border border-line bg-raised px-3.5 py-3 text-sm shadow-lift"
          >
            {t.kind === 'success' ? (
              <CircleCheck className="mt-px size-4 shrink-0 text-success" />
            ) : (
              <CircleAlert className="mt-px size-4 shrink-0 text-danger" />
            )}
            <p className="flex-1 text-text">{t.text}</p>
            {t.action && (
              <button
                className="shrink-0 font-medium text-primary-text hover:underline"
                onClick={() => {
                  t.action!.run()
                  dismiss(t.id)
                }}
              >
                {t.action.label}
              </button>
            )}
            <button aria-label="Dismiss" className="shrink-0 text-faint hover:text-text" onClick={() => dismiss(t.id)}>
              <X className="size-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast outside ToastProvider')
  return ctx
}
