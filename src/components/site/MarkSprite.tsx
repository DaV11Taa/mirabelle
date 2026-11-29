import { MARK_PATHS, MARK_VIEWBOX } from './mark-paths'

/** Hidden SVG sprite; everything else draws the mark with <use href="#mark" />. */
export function MarkSprite() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
      <symbol id="mark" viewBox={MARK_VIEWBOX}>
        {MARK_PATHS.map((p) => (
          <path key={p.transform} d={p.d} fill="currentColor" transform={p.transform} />
        ))}
      </symbol>
    </svg>
  )
}

export function Mark({ className }: { className?: string }) {
  return (
    <svg className={className} aria-hidden="true">
      <use href="#mark" />
    </svg>
  )
}
