'use client'

import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'

const STORAGE_KEY = 'mtd-lab:colour-theme'

const themes = [
  { id: 'midnight', label: 'Midnight', colour: '#071128' },
  { id: 'ocean', label: 'Ocean', colour: '#073149' },
  { id: 'forest', label: 'Forest', colour: '#103629' },
  { id: 'plum', label: 'Plum', colour: '#351342' },
] as const

type ThemeId = (typeof themes)[number]['id']

function isTheme(value: string | null): value is ThemeId {
  return themes.some(theme => theme.id === value)
}

export default function ThemePicker() {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState<ThemeId>('midnight')
  const pickerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    if (isTheme(stored)) setSelected(stored)
  }, [])

  useEffect(() => {
    function close(event: MouseEvent) {
      if (!pickerRef.current?.contains(event.target as Node)) setOpen(false)
    }
    function closeWithKeyboard(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', closeWithKeyboard)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', closeWithKeyboard)
    }
  }, [])

  if (pathname === '/login' || pathname === '/register' || pathname === '/forgot-password' || pathname.startsWith('/help')) return null

  function choose(theme: ThemeId) {
    document.documentElement.dataset.mtdTheme = theme
    window.localStorage.setItem(STORAGE_KEY, theme)
    setSelected(theme)
    setOpen(false)
  }

  const current = themes.find(theme => theme.id === selected) || themes[0]

  return <div className="themePicker" ref={pickerRef}>
    <button
      className="themePickerButton"
      type="button"
      aria-haspopup="listbox"
      aria-expanded={open}
      aria-controls="mtd-colour-themes"
      onClick={() => setOpen(value => !value)}
    >
      <span className="themeSwatch" style={{ background: current.colour }} aria-hidden="true" />
      <span>Colour</span>
    </button>
    {open && <div className="themeMenu" id="mtd-colour-themes" role="listbox" aria-label="Choose background colour">
      <strong>Background colour</strong>
      <span className="themeMenuHint">Saved on this browser</span>
      {themes.map(theme => <button
        key={theme.id}
        type="button"
        role="option"
        aria-selected={selected === theme.id}
        className={selected === theme.id ? 'themeOption themeOptionSelected' : 'themeOption'}
        onClick={() => choose(theme.id)}
      >
        <span className="themeSwatch" style={{ background: theme.colour }} aria-hidden="true" />
        <span>{theme.label}</span>
        {selected === theme.id && <span className="themeCheck" aria-hidden="true">✓</span>}
      </button>)}
    </div>}
  </div>
}
