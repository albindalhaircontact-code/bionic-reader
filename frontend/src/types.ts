// Re-export the domain types from the local quantum engine.
// Kept as a single import surface so components don't reach into ./lib/quantum
// every time.

export type {
  Archetype,
  ChatTurn,
  WaveRecipe,
  WaveSignal,
} from './lib/quantum'
