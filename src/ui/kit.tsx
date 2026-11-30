import { useEffect, type ReactNode, type ButtonHTMLAttributes } from 'react'
import { createPortal } from 'react-dom'
import { Link, useNavigate } from 'react-router-dom'
import type { Lang } from '../core/types'
import { LANG_META } from '../content/languages'

export function Btn({ variant = 'primary', className = '', ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'soft' | 'danger' }) {
  const v = {
    primary: 'bg-accent text-paper hover:opacity-90',
    soft: 'bg-accent-soft text-accent hover:opacity-90',
    ghost: 'border border-line text-ink hover:bg-accent-soft',
    danger: 'border border-bad text-bad hover:bg-bad/10',
  }[variant]
  return <button {...p} className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-[15px] font-medium transition active:scale-[0.98] disabled:opacity-40 disabled:pointer-events-none ${v} ${className}`} />
}

export function Card({ children, className = '', onClick }: { children: ReactNode; className?: string; onClick?: () => void }) {
  return <div onClick={onClick} className={`rounded-2xl border border-line bg-card p-4 ${onClick ? 'cursor-pointer active:scale-[0.995] transition' : ''} ${className}`}>{children}</div>
}

export function Header({ title, back, right, sub }: { title: string; back?: string | boolean; right?: ReactNode; sub?: string }) {
  const nav = useNavigate()
  return (
    <header className="safe-top sticky top-0 z-20 bg-paper/90 backdrop-blur border-b border-line/60">
      <div className="mx-auto flex max-w-3xl items-center gap-2 px-4 py-3">
        {back && <button aria-label="Назад" onClick={() => (typeof back === 'string' ? nav(back) : nav(-1))} className="-ml-2 rounded-lg px-2 py-1 text-xl text-accent">‹</button>}
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[17px] font-semibold">{title}</h1>
          {sub && <p className="truncate text-xs text-mute">{sub}</p>}
        </div>
        {right}
      </div>
    </header>
  )
}

export const Page = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <main className={`mx-auto max-w-3xl px-4 pb-28 pt-4 ${className}`}>{children}</main>
)

export function Bar({ value, color = 'var(--color-accent)', className = '' }: { value: number; color?: string; className?: string }) {
  return <div className={`h-1.5 w-full overflow-hidden rounded-full bg-line ${className}`}><div className="h-full rounded-full transition-all" style={{ width: `${Math.round(Math.max(0, Math.min(1, value)) * 100)}%`, background: color }} /></div>
}

export function Pill({ children, tone = 'mute' }: { children: ReactNode; tone?: 'mute' | 'good' | 'warn' | 'bad' | 'accent' }) {
  const c = { mute: 'bg-line/70 text-mute', good: 'bg-good/15 text-good', warn: 'bg-warn/15 text-warn', bad: 'bg-bad/15 text-bad', accent: 'bg-accent-soft text-accent' }[tone]
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${c}`}>{children}</span>
}

export function LangBadge({ lang, size = 'sm' }: { lang: Lang; size?: 'sm' | 'lg' }) {
  const m = LANG_META[lang]
  return <span className={`inline-flex shrink-0 items-center justify-center rounded-lg font-semibold text-white ${size === 'lg' ? 'h-10 w-10 text-sm' : 'h-6 w-7 text-[10px]'}`} style={{ background: m.color }}>{m.flag}</span>
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [open, onClose])
  if (!open) return null
  // Portal to <body>: a parent with backdrop-filter (sticky header) would otherwise clip a fixed overlay.
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 sm:items-center sm:p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()} className="safe-bottom max-h-[88dvh] w-full max-w-xl overflow-y-auto overscroll-contain rounded-t-3xl bg-paper p-5 shadow-xl sm:rounded-3xl">
        <div className="mb-3 flex items-center gap-2">
          <h2 className="flex-1 text-lg font-semibold">{title}</h2>
          <button onClick={onClose} aria-label="Закрыть" className="rounded-full bg-line/70 px-2.5 py-1 text-mute">✕</button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  )
}

export function Empty({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-line p-6 text-center">
      <p className="font-medium">{title}</p>
      {text && <p className="mt-1 text-sm text-mute">{text}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}

export function Row({ to, icon, title, sub, right }: { to: string; icon?: ReactNode; title: string; sub?: string; right?: ReactNode }) {
  return (
    <Link to={to} className="flex items-center gap-3 border-b border-line/70 px-1 py-3 last:border-0">
      {icon && <span className="w-7 text-center text-lg">{icon}</span>}
      <span className="min-w-0 flex-1"><span className="block truncate">{title}</span>{sub && <span className="block truncate text-xs text-mute">{sub}</span>}</span>
      {right}<span className="text-mute">›</span>
    </Link>
  )
}

export function Seg<T extends string>({ value, options, onChange }: { value: T; options: { v: T; l: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex gap-1 overflow-x-auto rounded-xl bg-line/60 p-1">
      {options.map((o) => (
        <button key={o.v} onClick={() => onChange(o.v)} className={`shrink-0 rounded-lg px-3 py-1.5 text-sm ${value === o.v ? 'bg-card font-medium shadow-sm' : 'text-mute'}`}>{o.l}</button>
      ))}
    </div>
  )
}

export function Note({ children, tone = 'accent' }: { children: ReactNode; tone?: 'accent' | 'warn' | 'bad' | 'good' }) {
  const c = { accent: 'bg-accent-soft text-ink', warn: 'bg-warn/12 text-ink', bad: 'bg-bad/10 text-ink', good: 'bg-good/12 text-ink' }[tone]
  return <div className={`rounded-xl px-3 py-2 text-sm ${c}`}>{children}</div>
}

export function Spinner({ label }: { label?: string }) {
  return <div className="flex items-center gap-2 py-4 text-sm text-mute"><span className="h-4 w-4 animate-spin rounded-full border-2 border-accent border-t-transparent" />{label}</div>
}

export const pct = (x: number | null | undefined) => (x == null ? '—' : `${Math.round(x * 100)}%`)
