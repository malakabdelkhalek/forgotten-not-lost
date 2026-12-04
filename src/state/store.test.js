import { describe, it, expect, beforeEach } from 'vitest';
import { useMuseum } from './store.js';

const S = () => useMuseum.getState();

describe('store API (PROJECT_BRIEF §5)', () => {
  beforeEach(() => useMuseum.setState({ revealed: new Set(), chips: 0, decisionLog: [], selectedEventId: null }));

  it('exposes every contract key', () => {
    for (const k of ['currentYear', 'setYear', 'selectedEventId', 'selectEvent', 'revealed', 'reveal', 'isRevealable',
      'isVisible', 'chips', 'addChips', 'spendChips', 'settings', 'setSetting', 'decisionLog', 'logDecision',
      'eventsByYear', 'branchOf', 'yearsWithEvents']) expect(S()).toHaveProperty(k);
    for (const k of ['accessibleMode', 'reducedMotion', 'mascotLevel', 'muted', 'introSeen', 'lang']) expect(S().settings).toHaveProperty(k);
  });

  it('years, events by year, navigation', () => {
    const years = S().yearsWithEvents();
    for (let y = 2006; y <= 2026; y++) expect(years).toContain(y); // every past room has exhibits
    expect(years).toContain(2031);
    expect(S().currentYear).toBe(2006);
    S().setYear(2012);
    expect(S().currentYear).toBe(2012);
    expect(S().eventsByYear(2012).map((e) => e.id)).toContain('e2012_alexnet');
    for (let y = 2006; y <= 2026; y++) expect(S().eventsByYear(y).length).toBeLessThanOrEqual(10); // room capacity
    S().selectEvent('e2007_iphone');
    expect(S().selectedEventId).toBe('e2007_iphone');
  });

  it('reveal flow on the sample data', () => {
    expect(S().isVisible('e2031_offline_assistant')).toBe(true);    // blurred: has past parents
    expect(S().isRevealable('e2031_offline_assistant')).toBe(true);
    expect(S().reveal('e2012_alexnet')).toBe(false);                 // past: nothing to reveal
    expect(S().reveal('e2031_offline_assistant')).toBe(true);
    expect(S().revealed.has('e2031_offline_assistant')).toBe(true);
    expect(S().isRevealable('e2031_offline_assistant')).toBe(false); // already revealed
  });

  it('chips never go negative', () => {
    S().addChips(5);
    expect(S().spendChips(10)).toBe(false);
    expect(S().chips).toBe(5);
    expect(S().spendChips(3)).toBe(true);
    expect(S().chips).toBe(2);
  });

  it('settings and decision log', () => {
    S().setSetting('lang', 'en');
    expect(S().settings.lang).toBe('en');
    expect(S().settings.muted).toBe(true); // other keys kept
    S().logDecision({ eventId: 'e2031_offline_assistant', action: 'flagged', reason: 'duplicate parent' });
    expect(S().decisionLog[0].reason).toBe('duplicate parent');
    expect(typeof S().decisionLog[0].at).toBe('string');
  });

  it('branchOf on sample data', () => {
    const br = S().branchOf('e2031_offline_assistant');
    expect(br.ancestors).toEqual(expect.arrayContaining(['e2007_iphone', 'e2012_alexnet', 'e2026_nuit20']));
    expect(br.descendants.every((id) => S().getEvent(id).year > 2031)).toBe(true);
    expect(br.edges.filter((e) => e.to === 'e2031_offline_assistant').length).toBeGreaterThanOrEqual(3);
  });
});
