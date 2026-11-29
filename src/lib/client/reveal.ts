'use client'

/* Scroll-in animation: elements with class "rv" fade up once when they enter the viewport.
   The hidden starting state only applies when the page script runs (see the inline script in the layout). */

let observer: IntersectionObserver | null = null

function getObserver() {
  observer ??= new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue
        e.target.classList.add('in')
        observer?.unobserve(e.target)
      }
    },
    { threshold: 0.15 },
  )
  return observer
}

export function reveal(el: Element | null, index = 0) {
  if (!el || el.classList.contains('in') || typeof IntersectionObserver === 'undefined') return
  ;(el as HTMLElement).style.transitionDelay = `${index * 60}ms`
  getObserver().observe(el)
}
