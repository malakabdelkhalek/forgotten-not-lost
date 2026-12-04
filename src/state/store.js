// Shared museum store (zustand). Contract: PROJECT_BRIEF §5 "Store API contract".
// Changing names or behaviour here = PR titled "CONTRACT CHANGE:" + Youssef's approval.
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import events from '../data/events.json';
import edges from '../data/edges.json';
import { buildGraph, isRevealableIn, isVisibleIn, branchOfIn } from './graph.js';

const graph = buildGraph(events, edges);

// localStorage can be missing or throw (private mode, sandboxed iframe): never crash.
const safeStorage = {
  getItem: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  setItem: (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
  removeItem: (k) => { try { localStorage.removeItem(k); } catch { /* ignore */ } },
};

const prefersReducedMotion = () => {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
};

const DEFAULT_SETTINGS = {
  accessibleMode: false,
  reducedMotion: prefersReducedMotion(),
  mascotLevel: 2, // 0 = silent … 4 = chatty (Ahmed's slider)
  muted: true,
  voice: true, // WP4/WP10: the intro AI and Minute speak out loud (Web Speech API); off → text only
  introSeen: false,
  lang: 'fr',
};

export const useMuseum = create(
  persist(
    (set, get) => ({
      // ---- navigation ----
      currentYear: graph.years[0] ?? 2006,
      setYear: (y) => set({ currentYear: y }),

      selectedEventId: null,
      selectEvent: (id) => set({ selectedEventId: id ?? null }),

      // ---- reveal (PROJECT_BRIEF §2.4) ----
      revealed: new Set(), // future event ids only; past events always count as revealed
      /** Reveals a revealable future event. Returns true if it is (now) revealed. */
      reveal: (id) => {
        const { revealed } = get();
        if (revealed.has(id)) return true;
        if (!isRevealableIn(graph, id, revealed)) return false;
        set({ revealed: new Set([...revealed, id]) });
        return true;
      },
      isRevealable: (id) => isRevealableIn(graph, id, get().revealed),
      isVisible: (id) => isVisibleIn(graph, id, get().revealed),

      // ---- casino chips (CGI défi) ----
      chips: 0,
      addChips: (n) => set((s) => ({ chips: s.chips + Math.max(0, n) })),
      /** Returns false (and spends nothing) if there are not enough chips. */
      spendChips: (n) => {
        if (n < 0 || get().chips < n) return false;
        set((s) => ({ chips: s.chips - n }));
        return true;
      },

      // ---- settings ----
      settings: DEFAULT_SETTINGS,
      setSetting: (k, v) => set((s) => ({ settings: { ...s.settings, [k]: v } })),

      // ---- Data Detective decision log ----
      decisionLog: [],
      /** entry: { eventId, action: 'accepted' | 'flagged', reason, before, after } */
      logDecision: (entry) => set((s) => ({ decisionLog: [...s.decisionLog, { ...entry, at: new Date().toISOString() }] })),

      // ---- selectors ----
      eventsByYear: (y) => graph.byYear.get(y) || [],
      branchOf: (id) => branchOfIn(graph, id),
      yearsWithEvents: () => graph.years,

      // extra read-only helpers (not in the contract, safe to ignore)
      getEvent: (id) => graph.byId.get(id) || null,
      parentsOf: (id) => graph.parents.get(id) || [],
      childrenOf: (id) => graph.children.get(id) || [],
    }),
    {
      name: 'museum-2046-v1',
      storage: createJSONStorage(() => safeStorage, {
        // Sets are not JSON: store `revealed` as an array.
        replacer: (key, value) => (value instanceof Set ? { __set: [...value] } : value),
        reviver: (key, value) => (value && Array.isArray(value.__set) ? new Set(value.__set) : value),
      }),
      partialize: (s) => ({ revealed: s.revealed, chips: s.chips, settings: s.settings, decisionLog: s.decisionLog }),
      // Keep new default settings keys when an older save is loaded; drop unknown/stale ids.
      merge: (saved, current) => {
        const revealed = new Set([...(saved?.revealed || [])].filter((id) => graph.byId.has(id)));
        return {
          ...current,
          ...saved,
          revealed,
          settings: { ...current.settings, ...(saved?.settings || {}) },
        };
      },
    },
  ),
);

export { graph };
