'use client'
import { useState } from 'react'

/* The Google Maps embed loads a lot of third-party code, so it only loads when the visitor asks for it. */
export function MapFacade({ src, title, label, hint }: { src: string; title: string; label: string; hint: string }) {
  const [open, setOpen] = useState(false)
  if (open) return <iframe src={src} title={title} referrerPolicy="no-referrer-when-downgrade" allowFullScreen />
  return (
    <button type="button" className="mapfacade" onClick={() => setOpen(true)}>
      <svg aria-hidden="true">
        <use href="#mark" />
      </svg>
      <span>{label}</span>
      <small>{hint}</small>
    </button>
  )
}
