import { useEffect, useRef, useState, type ReactNode } from 'react'
import { normalizeHex } from '../color'

export function Group({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(true)
  return (
    <section className="group">
      <button type="button" className="group-toggle" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        <span>{title}</span>
        <span className="group-mark">{open ? '–' : '+'}</span>
      </button>
      {open ? <div className="group-body">{children}</div> : null}
    </section>
  )
}

export function Slider({
  label,
  tip,
  value,
  min,
  max,
  step,
  onChange,
  onReset,
}: {
  label: string
  tip: string
  value: number
  min: number
  max: number
  step: number
  onChange: (value: number) => void
  onReset: () => void
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const cancel = useRef(false)
  const decimals = step < 1 ? Math.min(3, Math.ceil(-Math.log10(step))) : 0
  const text = value.toFixed(decimals)

  const commit = () => {
    setEditing(false)
    const next = Number(draft)
    if (!Number.isFinite(next)) return
    onChange(Math.min(max, Math.max(min, next)))
  }

  return (
    <div className="slider" title={tip}>
      <div className="slider-top">
        <span className="slider-label" onDoubleClick={() => onReset()}>
          {label}
        </span>
        {editing ? (
          <input
            className="slider-input"
            value={draft}
            autoFocus
            inputMode="decimal"
            aria-label={label}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={() => {
              if (cancel.current) {
                cancel.current = false
                setEditing(false)
                return
              }
              commit()
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') event.currentTarget.blur()
              if (event.key === 'Escape') {
                cancel.current = true
                event.currentTarget.blur()
              }
            }}
          />
        ) : (
          <button type="button" className="slider-value" onClick={() => { setDraft(String(value)); setEditing(true) }}>
            {text}
          </button>
        )}
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </div>
  )
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
  label: string
}) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

export function ColorControl({
  label,
  value,
  onChange,
  onReset,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  onReset: () => void
}) {
  const [draft, setDraft] = useState(value)
  const [focused, setFocused] = useState(false)
  useEffect(() => {
    if (!focused) setDraft(value)
  }, [value, focused])

  return (
    <div className="color-row">
      <span className="slider-label" onDoubleClick={onReset}>
        {label}
      </span>
      <input
        type="color"
        value={value}
        aria-label={`${label} picker`}
        onChange={(event) => onChange(event.target.value.toLowerCase())}
      />
      <input
        className="hex-input"
        value={focused ? draft : value}
        spellCheck={false}
        aria-label={`${label} hex`}
        onFocus={() => {
          setFocused(true)
          setDraft(value)
        }}
        onChange={(event) => {
          const next = event.target.value
          setDraft(next)
          const hex = normalizeHex(next)
          if (hex) onChange(hex)
        }}
        onBlur={() => {
          setFocused(false)
          const hex = normalizeHex(draft)
          if (hex) onChange(hex)
          else setDraft(value)
        }}
      />
    </div>
  )
}
