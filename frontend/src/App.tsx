import IntentionStudio from './components/IntentionStudio'

/**
 * The whole app is a single screen now — the Studio d'intention chat.
 * No more reader, no more onboarding, no more routing. Everything else
 * was stripped in the iOS-only refactor.
 */
function App() {
  return <IntentionStudio />
}

export default App
