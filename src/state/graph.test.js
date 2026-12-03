import { describe, it, expect } from 'vitest';
import { buildGraph, isRevealableIn, isVisibleIn, isRevealedIn, branchOfIn } from './graph.js';

// Tiny fixture: past A → B, B → F1 (future), F1 → F2, A → F3, dead-end past D, orphan future F4.
const ev = (id, year) => ({ id, year });
const events = [ev('a', 2006), ev('b', 2012), ev('d', 2020), ev('f1', 2030), ev('f2', 2035), ev('f3', 2040), ev('f4', 2045)];
const edges = [
  { from: 'a', to: 'b', type: 'led_to' },
  { from: 'b', to: 'f1', type: 'led_to' },
  { from: 'f1', to: 'f2', type: 'led_to' },
  { from: 'a', to: 'f3', type: 'caused' },
];
const g = buildGraph(events, edges);

describe('reveal rules (PROJECT_BRIEF §2.4)', () => {
  it('past events are always revealed and visible', () => {
    expect(isRevealedIn(g, 'a', new Set())).toBe(true);
    expect(isVisibleIn(g, 'd', new Set())).toBe(true);
    expect(isRevealableIn(g, 'a', new Set())).toBe(false);
  });
  it('a future event with a past parent is revealable (blurred)', () => {
    expect(isRevealableIn(g, 'f1', new Set())).toBe(true);
    expect(isRevealableIn(g, 'f3', new Set())).toBe(true);
    expect(isVisibleIn(g, 'f1', new Set())).toBe(true);
  });
  it('a future child of a hidden future event is not shown', () => {
    expect(isRevealableIn(g, 'f2', new Set())).toBe(false);
    expect(isVisibleIn(g, 'f2', new Set())).toBe(false);
  });
  it('revealing a parent makes its children revealable', () => {
    expect(isRevealableIn(g, 'f2', new Set(['f1']))).toBe(true);
  });
  it('already revealed is not "revealable" but is visible', () => {
    expect(isRevealableIn(g, 'f1', new Set(['f1']))).toBe(false);
    expect(isVisibleIn(g, 'f1', new Set(['f1']))).toBe(true);
  });
  it('a future event with no parents is never shown', () => {
    expect(isVisibleIn(g, 'f4', new Set())).toBe(false);
  });
});

describe('branchOf', () => {
  it('returns ancestors, descendants and inner edges sorted by year', () => {
    const br = branchOfIn(g, 'b');
    expect(br.ancestors).toEqual(['a']);
    expect(br.descendants).toEqual(['f1', 'f2']);
    expect(br.edges).toHaveLength(3); // a→b, b→f1, f1→f2 (a→f3 excluded)
  });
  it('unknown id → empty branch', () => {
    expect(branchOfIn(g, 'nope')).toEqual({ ancestors: [], descendants: [], edges: [] });
  });
});
