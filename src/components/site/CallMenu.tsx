'use client'
import { useEffect, useId, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'

/* The phone button in the header. It opens a small menu: a normal phone call or WhatsApp.
   Without JavaScript it is still a plain tel: link, so calling always works. */

type Labels = { aria: string; phone: string; whatsapp: string; message: string; newTab: string }

export function PhoneIcon() {
  return (
    <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z" />
    </svg>
  )
}

export function WhatsAppIcon() {
  return (
    <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5z" />
      <path
        className="fill"
        d="M9.4 7.9c.2 0 .4 0 .5.4l.7 1.6c.1.2 0 .4-.1.6l-.5.6c-.1.1-.2.3 0 .5.4.7 1 1.4 1.7 1.9.3.2.6.4 1 .5.2.1.3 0 .4-.1l.6-.7c.2-.2.3-.2.5-.1l1.5.7c.2.1.4.2.4.3 0 .5-.1 1-.5 1.3-.5.4-1.1.6-1.8.5-1.3-.2-2.4-.9-3.4-1.8-.8-.8-1.6-1.8-1.9-2.9-.2-.7 0-1.6.6-2.1.1-.1.3-.2.5-.2h.3z"
      />
    </svg>
  )
}

export function CallMenu({ phone, phoneDisplay, whatsappUrl, labels }: { phone: string; phoneDisplay: string; whatsappUrl: string; labels: Labels }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLAnchorElement>(null)
  const items = () => [...(root.current?.querySelectorAll<HTMLAnchorElement>('[role=menuitem]') ?? [])]

  const close = (focusTrigger: boolean) => {
    setOpen(false)
    if (focusTrigger) trigger.current?.focus()
  }

  // Close on a click elsewhere, on scroll, and when the window loses focus (e.g. the dialer opened).
  useEffect(() => {
    if (!open) return
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    const shut = () => setOpen(false)
    document.addEventListener('pointerdown', outside)
    window.addEventListener('scroll', shut, { passive: true })
    window.addEventListener('blur', shut)
    return () => {
      document.removeEventListener('pointerdown', outside)
      window.removeEventListener('scroll', shut)
      window.removeEventListener('blur', shut)
    }
  }, [open])

  const toggle = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault()
    setOpen((o) => !o)
  }

  const onTriggerKey = (e: KeyboardEvent<HTMLAnchorElement>) => {
    if (e.key === ' ' || e.key === 'ArrowDown') {
      e.preventDefault()
      setOpen(true)
      requestAnimationFrame(() => items()[0]?.focus())
    } else if (e.key === 'Enter') {
      // Enter fires click, which toggles; move focus into the menu once it is open.
      requestAnimationFrame(() => items()[0]?.focus())
    }
  }

  const onMenuKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const list = items()
    const i = list.indexOf(document.activeElement as HTMLAnchorElement)
    if (e.key === 'Escape') {
      e.preventDefault()
      close(true)
    } else if (e.key === 'Tab') {
      setOpen(false)
    } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
      e.preventDefault()
      const n = e.key === 'Home' ? 0 : e.key === 'End' ? list.length - 1 : (i + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length
      list[n]?.focus()
    }
  }

  return (
    <div className="callm" ref={root} onKeyDown={onMenuKey}>
      <a
        ref={trigger}
        className="tel"
        href={`tel:${phone}`}
        role="button"
        aria-label={labels.aria}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={id}
        onClick={toggle}
        onKeyDown={onTriggerKey}
      >
        <PhoneIcon />
      </a>
      <div className="callpop" id={id} role="menu" aria-label={labels.aria} hidden={!open}>
        <a role="menuitem" href={`tel:${phone}`} onClick={() => setOpen(false)}>
          <PhoneIcon />
          <span>
            {labels.phone}
            <small>{phoneDisplay}</small>
          </span>
        </a>
        <a role="menuitem" href={whatsappUrl} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)}>
          <WhatsAppIcon />
          <span>
            {labels.whatsapp}
            <small>{labels.message}</small>
          </span>
          <span className="vh"> {labels.newTab}</span>
        </a>
      </div>
    </div>
  )
}
