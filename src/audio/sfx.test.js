import { describe, it, expect } from 'vitest'
import { tickTimes } from './sfx.js'

describe('the jump in time', () => {
  it('the clock ticks faster and faster until it buzzes', () => {
    const ts = tickTimes(4)
    const gaps = ts.slice(1).map((x, i) => x - ts[i])
    expect(gaps[0]).toBeGreaterThan(0.5)
    expect(gaps.at(-1)).toBeLessThan(0.05)
    expect(gaps.every((g, i) => i === 0 || g <= gaps[i - 1] + 1e-9)).toBe(true)
    expect(ts.at(-1)).toBeLessThan(4)
  })
})
