/**
 * Minimal global store.
 *
 * The IntentionStudio component owns its own chat state (persisted via
 * Capacitor Preferences). All that lives here is the Mistral API key —
 * stored separately so it can be reused from any screen and so we can
 * isolate it for the settings view.
 */
import { create } from 'zustand'

interface AppState {
  mistralKey: string | null
  setMistralKey: (k: string | null) => void
}

export const useApp = create<AppState>()((set) => ({
  mistralKey: null,
  setMistralKey: (k) => set({ mistralKey: k && k.trim() ? k.trim() : null }),
}))
