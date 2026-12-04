// "Minute", the museum's hourglass keeper (WP10) — our own character, drawn as inline SVG.
// Honey-oak caps, gilded pillars, cream glass, honey sand (the museum's palette). The face lives
// in the top bulb; a gilded plaque on its base shows the year of the current room.
// Moods only swap face parts / add props; all motion is CSS (Mascot.css), switched off for reduced motion.
import { sandFlowsUp } from '../../world/glitches.js'

const OAK = '#b98a52'
const OAK_DARK = '#7c5530'
const GOLD = '#c9a24a'
const GLASS = '#f7f1e3'
const SAND = '#e2a94c'
const INK = '#3b2a1a'

function Eyes({ mood }) {
  if (mood === 'sleepy') {
    return (
      <g stroke={INK} strokeWidth="2" strokeLinecap="round" fill="none">
        <path d="M45 35 q4 3 8 0" /><path d="M67 35 q4 3 8 0" />
      </g>
    )
  }
  if (mood === 'happy' || mood === 'wave') {
    return (
      <g stroke={INK} strokeWidth="2.4" strokeLinecap="round" fill="none">
        <path d="M45 36 q4 -5 8 0" /><path d="M67 36 q4 -5 8 0" />
      </g>
    )
  }
  const look = mood === 'think' ? { x: 1.6, y: -1.6 } : { x: 0, y: 0 }
  return (
    <g className="mn-eyes">
      <ellipse cx={49 + look.x} cy={34 + look.y} rx="3.2" ry="4" fill={INK} />
      <ellipse cx={71 + look.x} cy={34 + look.y} rx="3.2" ry="4" fill={INK} />
      <circle cx={50.2 + look.x} cy={32.6 + look.y} r="1.1" fill="#fff" />
      <circle cx={72.2 + look.x} cy={32.6 + look.y} r="1.1" fill="#fff" />
      {mood === 'worried' && (
        <g stroke={INK} strokeWidth="1.8" strokeLinecap="round">
          <path d="M44 27 l8 -2.5" /><path d="M76 27 l-8 -2.5" />
        </g>
      )}
    </g>
  )
}

function Mouth({ mood }) {
  const common = { stroke: INK, strokeWidth: 2, strokeLinecap: 'round', fill: 'none' }
  switch (mood) {
    case 'happy':
    case 'wave':
      return <path d="M54 41 q6 7 12 0 z" fill={INK} stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
    case 'worried':
      return <path d="M54 44 q2 -2 4 0 t4 0 t4 0" {...common} />
    case 'sleepy':
      return <ellipse cx="60" cy="43" rx="2" ry="1.6" fill={INK} />
    case 'think':
      return <path d="M56 43 h7" {...common} />
    default:
      return <path d="M55 41.5 q5 4 10 0" {...common} />
  }
}

export default function MinuteFigure({ mood = 'idle', year }) {
  return (
    <svg className={`mn${sandFlowsUp(year) ? ' mn-glitch-up' : ''}`} viewBox="0 0 120 150" role="img" aria-hidden="true" focusable="false">
      <g className="mn-body">
        {/* little oak feet */}
        <ellipse cx="40" cy="143" rx="8" ry="4" fill={OAK_DARK} />
        <ellipse cx="80" cy="143" rx="8" ry="4" fill={OAK_DARK} />

        {/* arms: gilded wire with round oak knobs */}
        <g className="mn-arm mn-arm-left">
          <path d="M28 80 q-14 6 -14 20" stroke={GOLD} strokeWidth="3" strokeLinecap="round" fill="none" />
          <circle cx="14" cy="102" r="5" fill={OAK} stroke={OAK_DARK} strokeWidth="1.2" />
        </g>
        <g className="mn-arm mn-arm-right">
          <path d="M92 80 q14 6 14 20" stroke={GOLD} strokeWidth="3" strokeLinecap="round" fill="none" />
          <circle cx="106" cy="102" r="5" fill={OAK} stroke={OAK_DARK} strokeWidth="1.2" />
        </g>

        {/* glass + sand */}
        <path d="M34 22 H86 C86 50 66 62 62 75 C66 88 86 100 86 128 H34 C34 100 54 88 58 75 C54 62 34 50 34 22 Z"
          fill={GLASS} stroke="#9c7a45" strokeWidth="1.6" />
        <path className="mn-sand-top" d="M45 52 H75 C71 61 63 68 60 75 C57 68 49 61 45 52 Z" fill={SAND} />
        <path className="mn-sand-bottom" d="M39 127 C45 111 54 105 60 103 C66 105 75 111 81 127 Z" fill={SAND} />
        {mood !== 'sleepy' && (
          <line className="mn-stream" x1="60" y1="75" x2="60" y2="104" stroke={SAND} strokeWidth="1.6" strokeDasharray="2 3" />
        )}
        <path d="M40 28 C41 40 46 48 52 54" stroke="#fff" strokeOpacity="0.7" strokeWidth="2" strokeLinecap="round" fill="none" />

        {/* gilded pillars and honey-oak caps */}
        <rect x="26" y="20" width="4" height="110" rx="2" fill={GOLD} />
        <rect x="90" y="20" width="4" height="110" rx="2" fill={GOLD} />
        <rect x="20" y="10" width="80" height="12" rx="4" fill={OAK} stroke={OAK_DARK} strokeWidth="1.4" />
        <rect x="20" y="128" width="80" height="12" rx="4" fill={OAK} stroke={OAK_DARK} strokeWidth="1.4" />
        <path d="M26 16 h68 M26 134 h68" stroke={OAK_DARK} strokeOpacity="0.35" strokeWidth="1" />

        {/* gilded museum plaque with the current room's year */}
        {year != null && (
          <g className="mn-tag">
            <rect x="45" y="129.5" width="30" height="9" rx="1.5" fill={GOLD} stroke="#9c7a45" strokeWidth="0.8" />
            <text x="60" y="136.6" textAnchor="middle" fontSize="7" fontWeight="700" fontFamily="system-ui, sans-serif" fill={INK}>{year}</text>
          </g>
        )}

        {/* face */}
        <ellipse cx="44" cy="41" rx="3.5" ry="2.2" fill="#e8907a" opacity="0.45" />
        <ellipse cx="76" cy="41" rx="3.5" ry="2.2" fill="#e8907a" opacity="0.45" />
        <Eyes mood={mood} />
        <Mouth mood={mood} />
      </g>

      {/* mood props (outside the body so they do not bob with it) */}
      {mood === 'happy' && (
        <g className="mn-sparkles" fill={GOLD}>
          <path d="M10 30 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2 z" />
          <path d="M106 22 l1.5 4 l4 1.5 l-4 1.5 l-1.5 4 l-1.5 -4 l-4 -1.5 l4 -1.5 z" />
        </g>
      )}
      {mood === 'worried' && <path className="mn-drop" d="M84 26 q-3 5 0 7 q3 -2 0 -7 z" fill="#8cc7e8" />}
      {mood === 'think' && (
        <g className="mn-dots" fill={OAK_DARK}>
          <circle cx="98" cy="8" r="2" /><circle cx="105" cy="5" r="2" /><circle cx="112" cy="2" r="2" />
        </g>
      )}
      {mood === 'sleepy' && (
        <text className="mn-z" x="96" y="14" fontSize="12" fontFamily="system-ui, sans-serif" fontWeight="700" fill={OAK_DARK}>z</text>
      )}
    </svg>
  )
}
