// Era colour grade (owner: Youssef, WP3). The room is the SAME in every year: past and future only
// differ by a light "camera filter" on the lights, fog and glows — never by materials or architecture.
//   past (≤ LAST_PAST_YEAR): gentle warm, slightly amber light
//   future (≥ LAST_PAST_YEAR + 1): gentle cool, slightly blue light, a touch more haze
export const GRADE = {
  past: {
    key: '#fff5ea', // daylight from the windows and the laylight
    sky: '#fffaf4', // hemisphere (from above)
    ground: '#e4dbd0', // hemisphere (bounce from the oak floor, lights the ceiling)
    spot: '#ffe4c4', // track spots on the exhibits (~2800 K, warm gallery light)
    window: '#fff4e4', // emissive windows / laylight glass
    glow: '#ffd9a6', // light behind the doors
    fog: '#f1e8de',
    haze: [26, 75], // fog near / far (metres)
    dust: '#ffe6c2',
  },
  future: {
    key: '#e8f0ff',
    sky: '#edf3ff',
    ground: '#d9dadd',
    spot: '#e6efff',
    window: '#e6f0ff',
    glow: '#bfe0ff',
    fog: '#dde7f1',
    haze: [13, 55],
    dust: '#dcecff',
  },
}

export const gradeFor = (future) => (future ? GRADE.future : GRADE.past)
