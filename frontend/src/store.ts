import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AppMode, Document, Settings } from './types'
import { defaultSettings } from './types'

interface AppState {
  mode: AppMode

  // Document & UI state
  document: Document | null
  /**
   * The original uploaded `File` object (DOCX/PDF/PPTX/XLSX). Kept in memory
   * so we can ship its raw bytes back to the in-place exporter endpoint and
   * produce a fidelity-preserving transformed file. Cleared whenever the
   * user loads a different document. Not persisted to localStorage.
   */
  sourceFile: File | null
  settings: Settings
  busy: boolean
  error: string | null

  // Actions
  setMode: (m: AppMode) => void
  setDocument: (d: Document | null, file?: File | null) => void
  setSettings: (patch: Partial<Settings>) => void
  resetSettings: () => void
  setBusy: (b: boolean) => void
  setError: (e: string | null) => void
}

export const useApp = create<AppState>()(
  persist(
    (set) => ({
      mode: 'welcome',
      document: null,
      sourceFile: null,
      settings: defaultSettings,
      busy: false,
      error: null,

      setMode: (mode) => set({ mode }),
      setDocument: (d, file = null) =>
        set({ document: d, sourceFile: file ?? null, error: null }),
      setSettings: (patch) => set((state) => ({ settings: { ...state.settings, ...patch } })),
      resetSettings: () => set({ settings: { ...defaultSettings } }),
      setBusy: (busy) => set({ busy }),
      setError: (error) => set({ error }),
    }),
    {
      name: 'bionic-reader-state',
      version: 3,
      partialize: (state) => ({
        mode: state.mode,
        settings: state.settings,
      }),
      migrate: (persisted: unknown, version): unknown => {
        const p = (persisted as Record<string, unknown>) ?? {}
        // v1/v2 had onboardingDone / profile / guided mode — drop them.
        // Also rename old 'guided'/'expert' modes to 'reader'.
        if (version < 3) {
          const oldMode = p.mode
          const mode =
            oldMode === 'guided' || oldMode === 'expert'
              ? 'reader'
              : oldMode === 'intention' || oldMode === 'welcome'
                ? oldMode
                : 'welcome'
          return {
            mode,
            settings: { ...defaultSettings, ...((p.settings as Partial<Settings>) ?? {}) },
          }
        }
        return p
      },
    },
  ),
)
