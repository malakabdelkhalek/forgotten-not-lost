// Branch view (owner: Malak, WP5) as a "butterfly" memory map:
// centre gem = this exhibit · left wing = what led here · right wing = what came next.
// Every gem is a real <button> (Tab follows the timeline); paths are drawn in an SVG behind them.
// Reveal rules: PROJECT_BRIEF §2.4.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useMuseum } from '../../state/store.js'
import { t, field } from '../../i18n/index.js'
import { buildBranchModel } from './branchModel.js'
import { requestReveal } from './betBridge.js'

const STEP_X = 92  // px between rings
const STEP_Y = 70  // px between gems of the same ring
const MARGIN = 46  // px around the map
const GEM = 27     // gem radius (px)

const hexPoints = (r) =>
  Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i + Math.PI / 6
    return `${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`
  }).join(' ')

function Gem({ node, big }) {
  const r = big ? GEM + 6 : GEM
  return (
    <svg className="gem-svg" width={r * 2 + 8} height={r * 2 + 8} viewBox={`${-r - 4} ${-r - 4} ${r * 2 + 8} ${r * 2 + 8}`} aria-hidden="true" focusable="false">
      {big && <polygon points={hexPoints(r + 3)} className="gem-ring" />}
      <polygon points={hexPoints(r)} className="gem-body" />
      <polygon points={hexPoints(r * 0.72)} className="gem-facet" />
      <text className="gem-year" textAnchor="middle" dominantBaseline="central" y={node.state === 'revealable' ? -5 : 0}>{node.year}</text>
      {node.state === 'revealable' && <text className="gem-q" textAnchor="middle" dominantBaseline="central" y={11}>?</text>}
    </svg>
  )
}

export default function BranchView({ eventId, lang, onAnnounce }) {
  const revealed = useMuseum((s) => s.revealed) // re-render after a reveal
  const api = useMuseum.getState()
  const scrollRef = useRef(null)
  const [info, setInfo] = useState(null) // gem currently hovered / focused → info bar
  const model = useMemo(
    () => buildBranchModel(eventId, api),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [eventId, revealed],
  )

  // Wide maps scroll sideways: keep the centre gem in view.
  useEffect(() => {
    setInfo(null)
    const box = scrollRef.current
    const cur = box?.querySelector('.is-current')
    if (box && cur) box.scrollLeft = cur.offsetLeft - box.clientWidth / 2
  }, [eventId, model])

  if (model.nodes.length <= 1) {
    return <p className="branch-empty">{t('panel.branchEmpty', lang)}</p>
  }

  // ---- layout ----
  const spread = (n) => STEP_Y * (0.9 + 0.18 * n.depth) // wings open up further out
  let half = 0
  for (const n of model.nodes) half = Math.max(half, ((n.count - 1) / 2) * spread(n))
  const width = (model.maxLeft + model.maxRight) * STEP_X + MARGIN * 2
  const height = Math.max(130, half * 2 + MARGIN * 2 + 10)
  const cx = MARGIN + model.maxLeft * STEP_X
  const cy = height / 2
  const pos = new Map(model.nodes.map((n) => {
    const dir = n.side === 'left' ? -1 : n.side === 'right' ? 1 : 0
    return [n.id, { x: cx + dir * n.depth * STEP_X, y: cy + (n.index - (n.count - 1) / 2) * spread(n) }]
  }))

  const jumpTo = (node) => { api.setYear(node.year); api.selectEvent(node.id) }
  const reveal = (node) => {
    requestReveal(node.id, () => {
      if (useMuseum.getState().reveal(node.id)) {
        onAnnounce?.(t('panel.revealedAnnounce', lang, { year: node.year, title: field(node.event, 'title', lang) }))
      }
    })
  }

  const infoText = (n) => {
    if (!n) return t('panel.mapHint', lang)
    if (n.state === 'revealable') return `${n.year} · ${t('panel.forgottenTip', lang)}`
    const rel = n.state === 'current' ? t('panel.youAreHere', lang) : t(`panel.relation.${n.relation}`, lang)
    return `${n.year} · ${field(n.event, 'title', lang)} — ${rel}${n.event.fictional ? ` (${t('panel.fictionShort', lang)})` : ''}`
  }

  return (
    <div className="branch">
      <div className="branch-scroll" ref={scrollRef}>
        <div className="branch-canvas" style={{ width, height }}>
          <svg className="branch-links" width={width} height={height} aria-hidden="true" focusable="false">
            <defs>
              {['led_to', 'solved_by', 'caused'].map((type) => (
                <marker key={type} id={`arrow-${type}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M0 0 L10 5 L0 10 z" className={`arrow-${type}`} />
                </marker>
              ))}
            </defs>
            {model.edges.map((e) => {
              const a = pos.get(e.from), b = pos.get(e.to)
              const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1
              const ra = e.from === eventId ? GEM + 10 : GEM + 3, rb = e.to === eventId ? GEM + 12 : GEM + 5
              const x1 = a.x + (dx / len) * ra, y1 = a.y + (dy / len) * ra
              const x2 = b.x - (dx / len) * rb, y2 = b.y - (dy / len) * rb
              const mx = (x1 + x2) / 2 // gentle S-curve, like a path on a level map
              const d = `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`
              return (
                <g key={`${e.from}-${e.to}`}>
                  <path className="path-bed" d={d} />
                  <path className={`branch-link link-${e.type}`} d={d} markerEnd={`url(#arrow-${e.type})`} />
                </g>
              )
            })}
          </svg>

          {model.nodes.map((n) => {
            const p = pos.get(n.id)
            const title = field(n.event, 'title', lang)
            const isCurrent = n.state === 'current'
            const forgotten = n.state === 'revealable'
            const label = forgotten
              ? `${t('panel.forgottenLabel', lang, { year: n.year })}. ${t('panel.forgottenTip', lang)}`
              : `${n.year}, ${title}. ${isCurrent ? t('panel.youAreHere', lang) : t(`panel.relation.${n.relation}`, lang)}${n.event.fictional ? `. ${t('panel.fictionShort', lang)}` : ''}`
            return (
              <button
                key={n.id}
                type="button"
                className={`gem is-${n.state}${n.event.fictional ? ' is-fiction' : ''}`}
                style={{ left: p.x, top: p.y }}
                aria-current={isCurrent ? 'true' : undefined}
                aria-label={label}
                onClick={isCurrent ? undefined : forgotten ? () => reveal(n) : () => jumpTo(n)}
                onMouseEnter={() => setInfo(n)}
                onMouseLeave={() => setInfo(null)}
                onFocus={() => setInfo(n)}
                onBlur={() => setInfo(null)}
              >
                <Gem node={n} big={isCurrent} />
              </button>
            )
          })}
        </div>
      </div>

      <p className={`map-info${info?.state === 'revealable' ? ' is-forgotten' : ''}`} aria-hidden="true">{infoText(info)}</p>

      <ul className="branch-legend" aria-label={t('panel.legend', lang)}>
        {['led_to', 'solved_by', 'caused'].map((type) => (
          <li key={type}>
            <svg width="34" height="10" aria-hidden="true" focusable="false"><line x1="1" y1="5" x2="33" y2="5" className={`branch-link link-${type}`} /></svg>
            {t(`panel.link.${type}`, lang)}
          </li>
        ))}
        <li><span className="legend-forgotten" aria-hidden="true">?</span>{t('panel.legendForgotten', lang)}</li>
      </ul>
    </div>
  )
}
