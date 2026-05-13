/**
 * The previous backend (FastAPI) has been removed: the app is now 100 %
 * client-side and bundles everything as an iOS .ipa via Capacitor.
 *
 * This file is kept only as a thin adapter that re-exports the local engine
 * under the same names the components used to import, so the migration is
 * minimally invasive.
 */

export type {
  Archetype,
  ChatTurn,
  WaveRecipe,
  WaveSignal,
} from './lib/quantum'

export {
  emitIntention as emitWave,
  receiveSignal as receiveWave,
} from './lib/quantum'
