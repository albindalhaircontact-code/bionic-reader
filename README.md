# Onde — application iOS de vœux quantiques

Application **iPhone** (cible : iPhone 16 Pro Max, compatible iPhone 13 Pro Max
et supérieur, **iOS 15+**) qui transforme une intention écrite en une onde
multi-canale synchronisée :

- **Entropie quantique réelle** — [ANU QRNG](https://qrng.anu.edu.au/) (fluctuations
  du vide quantique, interférométrie cohérente) mixée par XOR avec le bruit
  de l'IMU du téléphone (CoreMotion) pour qu'aucune émission ne soit jamais
  identique.
- **Audio binaural** + **ton isochrone** + **bourdon 528 Hz** via Web Audio API.
- **Halo visuel pulsé** à la fréquence du signal, cadencé 120 Hz sur ProMotion.
- **Haptique CoreHaptics** synchronisée via `@capacitor/haptics`.
- **22 archétypes** symboliques (style arcanes), avec optionnellement un
  raffinement créatif par **Mistral AI** (clé stockée *uniquement* sur le
  téléphone, dans Preferences/KeyChain).

Architecture & bases scientifiques (avec sources) : [`RESEARCH_WAVES.md`](./RESEARCH_WAVES.md).

---

## Installation gratuite sur iPhone (Sideloadly · Apple ID gratuit · 7 jours)

> Aucun compte développeur Apple payant n'est nécessaire. Sideloadly re-signe
> l'IPA avec ton Apple ID gratuit pour 7 jours. Limite : 3 apps sideloadées
> simultanément par Apple ID.

### Étape 1 — Télécharger l'IPA non signé

1. Va dans l'onglet **Actions** du dépôt GitHub :
   <https://github.com/albindalhaircontact-code/bionic-reader/actions>
2. Choisis le dernier run `Build unsigned iOS .ipa` réussi (coche verte).
3. Tout en bas de la page du run, télécharge l'artifact **`Onde-unsigned-ipa`**
   (~10 Mo).
4. Dézippe le `.zip` téléchargé → tu obtiens **`Onde-unsigned.ipa`**.

### Étape 2 — Installer Sideloadly

- macOS / Windows : <https://sideloadly.io/> (gratuit).
- Branche ton iPhone en USB.
- Sur ton iPhone : *Réglages → Confidentialité et sécurité → Mode développeur* : **active**.
  (iOS 16+ requiert ce mode pour les apps sideloadées.)

### Étape 3 — Signer + installer

1. Ouvre Sideloadly.
2. Glisse `Onde-unsigned.ipa` dans la fenêtre.
3. Entre ton **Apple ID gratuit** (même celui que ton iPhone, pas besoin de
   Developer Program).
4. Sideloadly va générer un bundle ID unique automatiquement (`com.<ton-id>.onde`)
   et installer l'app.
5. Première ouverture : *Réglages → Général → VPN et gestion de l'appareil*,
   trouve ton Apple ID, **fais confiance**.

### Étape 4 — Premier lancement

- Lance **Onde** depuis l'écran d'accueil.
- iOS demande la permission **Mouvement et Forme** → accepte (sert à mixer
  les capteurs dans l'entropie).
- (Optionnel) Tape sur l'icône ⚙ en haut à droite, colle ta clé Mistral
  (depuis <https://console.mistral.ai/api-keys>) pour activer le raffinement
  créatif. L'app marche très bien sans.
- Écris une intention → **Émettre**. Pour une lecture du moment → **Recevoir**.

### Étape 5 — Renouveler dans 7 jours

- L'app continuera à apparaître mais refusera de s'ouvrir après 7 jours.
- Replug ton iPhone, relance Sideloadly, glisse à nouveau le même `.ipa`,
  même Apple ID → re-signature en place, **les données restent** (chat,
  clé Mistral).

---

## Architecture

```
frontend/
├── src/
│   ├── App.tsx              — point d'entrée (rend uniquement IntentionStudio)
│   ├── components/
│   │   └── IntentionStudio.tsx — chat, halo, composer, settings
│   ├── lib/
│   │   ├── quantum.ts       — port TS de l'ancien backend (ANU QRNG, 22
│   │   │                       archétypes, BAND_RECIPES, optional Mistral)
│   │   ├── waveEngine.ts    — Web Audio + delegation haptique
│   │   └── sensors.ts       — Capacitor Haptics (CoreHaptics) + CoreMotion
│   │                          entropy stream + permissions iOS
│   └── store.ts             — Zustand store (clé Mistral seulement)
├── capacitor.config.json    — bundle id, appName, webDir
├── ios/                     — projet Xcode généré par `npx cap add ios`
└── package.json             — Capacitor 8 + plugins
.github/workflows/build-ios.yml — build unsigned .ipa sur macos-latest
```

**Aucun backend** : la version actuelle (post-refonte) est 100 % client-side.
La logique d'entropie quantique, le tirage d'archétype, le calcul de recette
d'onde et l'appel Mistral se font tous depuis l'app iOS.

---

## Développement local

Prérequis : Node 20+, Xcode 16+ (pour ouvrir le projet iOS).

```bash
cd frontend
npm ci
npm run dev          # preview web (http://localhost:5173)
npm run build        # build de prod
npx cap sync ios     # copie dist/ → ios/App/App/public
open ios/App/App.xcodeproj   # ouvre Xcode
```

Pour reproduire le build unsigned localement (macOS) :

```bash
cd frontend/ios/App
xcodebuild -resolvePackageDependencies -project App.xcodeproj -scheme App
xcodebuild \
  -project App.xcodeproj \
  -scheme App \
  -configuration Release \
  -destination 'generic/platform=iOS' \
  -archivePath /tmp/Onde.xcarchive \
  CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY="" \
  archive
mkdir -p /tmp/Payload
cp -R /tmp/Onde.xcarchive/Products/Applications/*.app /tmp/Payload/
( cd /tmp && zip -qr Onde-unsigned.ipa Payload )
```

## Lint / type-check

```bash
cd frontend
npm run lint
npx tsc -b --force
```

## Limites volontaires (cadre Apple gratuit)

- Pas de Push, HealthKit, App Groups, NFC, U2 UWB, Background processing.
- Pas d'App Store (sideloading uniquement).
- Le certificat expire au bout de 7 jours — renouveler via Sideloadly.

L'app est conçue pour fonctionner **entièrement dans cette sandbox**.
