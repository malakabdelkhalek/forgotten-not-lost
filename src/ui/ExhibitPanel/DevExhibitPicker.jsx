// DEV ONLY (npm run dev): lets us open any exhibit before the 3D rooms send clicks (Youssef's WP3).
// import.meta.env.DEV is false in `npm run build`, so this never ships to the live site.
import { useMuseum } from '../../state/store.js'
import { field } from '../../i18n/index.js'

export default function DevExhibitPicker({ lang }) {
  const years = useMuseum((s) => s.yearsWithEvents())
  const eventsByYear = useMuseum((s) => s.eventsByYear)
  const selectEvent = useMuseum((s) => s.selectEvent)
  if (!import.meta.env.DEV) return null

  return (
    <label className="dev-picker">
      <span>DEV · open exhibit</span>
      <select value="" onChange={(e) => e.target.value && selectEvent(e.target.value)}>
        <option value="">—</option>
        {years.flatMap((y) => eventsByYear(y)).map((ev) => (
          <option key={ev.id} value={ev.id}>{ev.year} · {field(ev, 'title', lang)}</option>
        ))}
      </select>
    </label>
  )
}
