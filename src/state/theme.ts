import { useSyncExternalStore } from 'react'

/*
  Theme lives outside React state so the top bar button and the command menu
  share it. The <html data-theme> attribute is the source of truth; an inline
  script in index.html sets it before first paint to avoid a flash.
*/

type Theme = 'dark' | 'light'
const listeners = new Set<() => void>()

function current(): Theme {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'
}

export function setTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0e1830' : '#fbf7ef')
  try {
    localStorage.setItem('tb-theme', theme)
  } catch {
    /* storage can be unavailable; the theme just won't persist */
  }
  listeners.forEach((l) => l())
}

export const toggleTheme = () => setTheme(current() === 'dark' ? 'light' : 'dark')

export function useTheme(): Theme {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    current,
  )
}
