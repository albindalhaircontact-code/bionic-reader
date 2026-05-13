# RESEARCH_WAVES.md — Ondes, intention, et corrélations mystique ↔ science

Ce document recense les bases scientifiques (et leurs limites) qui sous-tendent
le **Studio d'intention** de Bionic Reader. Tout ce qui n'est pas rigoureusement
sourcé a été écarté du code.

Méthodologie : pour chaque concept, j'ai cherché la publication originale, lu
l'abstract complet, vérifié si l'effet est *reproductible et établi*,
*plausible mais débattu*, ou *folklore non démontré*. Le code n'utilise que
les éléments des deux premières catégories — et l'UI le dit honnêtement à
l'utilisateur (« cadre rituel », pas « contrôle de la réalité »).

---

## 1. Aléa quantique — la seule chose qui soit *intrinsèquement* indéterministe

| Concept | Statut | Source clé |
|---|---|---|
| Fluctuations du vide quantique → QRNG | Établi | Symul, Assad & Lam, *Appl. Phys. Lett.* 98, 231103 (2011) |
| Mécanique quantique = indéterminisme fondamental (≠ statistique classique) | Établi | Bell, *Physics* 1, 195 (1964) ; Aspect, Grangier, Roger, *PRL* 49, 1804 (1982) |
| ANU QRNG public API (mesure réelle) | Établi | https://qrng.anu.edu.au/contact/api-documentation/ |

**Ce qu'on utilise** : ANU QRNG comme source d'entropie pour piocher un archétype
et générer des paramètres d'onde. Si l'API est down → fallback CSPRNG.

**Ce qu'on ne prétend pas** : que l'entropie « écoute » l'utilisateur. Le rôle
du QRNG est celui d'un dé impartial, pas d'un récepteur télépathique.

---

## 2. Effet observateur (double-fente) — débat actif

| Concept | Statut | Source clé |
|---|---|---|
| Patrouille de fentes : la mesure modifie la figure d'interférence | Établi (manuels de physique) | Feynman, *Lectures on Physics* III, ch. 1 (1965) |
| Conscience humaine pouvant moduler les patrons de franges | **Débattu** | Radin et al., *Front. Psychol.* 2020 ; Milojević & Elliott, *Prog. Brain Res.* 280:1-16 (2023) |
| Méta-analyses contestées | Critique active | Walleczek & von Stillfried (2019) ; commentaires *Front. Psychol.* |

**Pourquoi je le mentionne ici** : c'est l'intuition que l'utilisateur invoque
(« même les trucs mystiques sont après des trucs scientifiques »). Honnêtement,
l'effet de la conscience sur la matière reste **non démontré** dans des
protocoles strictement contrôlés. Il y a des résultats positifs (Radin) et
des nullages bien faits (Walleczek). On ne s'appuie donc pas dessus pour
*l'algorithme* — on le mentionne dans la doc utilisateur, sans prétendre.

---

## 3. Résonance de Schumann (7.83 Hz) — bien établie en géophysique

| Concept | Statut | Source clé |
|---|---|---|
| Cavité Terre-ionosphère résonne à 7.83 Hz (fondamental) + 14.3 / 20.8 / 27.3 / 33.8 Hz | Établi | Schumann, *Z. Naturforsch. A* 7:149 (1952) ; mesures NOAA continues |
| Densité spectrale EEG corrélée avec Schumann dans la bande 6-16 Hz | Évidence | Saroka & Persinger, *ILCPA* 39:166 (2014) ; Persinger, *PLOS ONE* 11(1):e0146595 (2016) |
| Cohérence en temps réel Schumann ↔ EEG (n=184, durée 3,5 ans) | Évidence | Persinger 2016, ci-dessus |
| Effet causal *prouvé* de Schumann sur cognition/humeur | **Non démontré** rigoureusement | revue *Electromagn. Biol. Med.* 44(3) (2024) |

**Ce qu'on utilise** : 7.83 Hz comme **fréquence d'entraînement isochrone**
(amplitude sonore modulée à 7.83 Hz) et comme **fréquence de pulsation
visuelle** (un halo qui pulse à 7.83 Hz). C'est légitime parce que 7.83 Hz est
au cœur de la bande alpha basse / theta haute (5-10 Hz), bande corrélée à
l'état méditatif. Le bénéfice direct n'est pas garanti, mais la fréquence
n'est pas arbitraire.

---

## 4. Battements binauraux et tons isochrones — preuves modérées

| Concept | Statut | Source clé |
|---|---|---|
| Battement binaural = artefact de localisation, créé par le cerveau quand chaque oreille reçoit une fréquence légèrement différente | Établi (audition 101) | Oster, *Sci. Am.* 229(4):94 (1973) |
| Entraînement EEG mesurable par battement binaural gamma + bruit blanc | **Évidence récente** | Nature *Scientific Reports* 15:5732 (2025) — Garcia-Argibay et al. ; n=80, EEG-confirmed entrainment |
| Effet sur l'attention soutenue | Mitigé, dépend des paramètres | revue SciELO Mex. 2021, 17 RCT analysés |
| Tons isochrones (pulsations d'amplitude) | Évidence plus faible que BB | revue SciELO 2021 |
| Cortisol salivaire abaissé après exposition à 528 Hz | **Pilote positif (n=9)** | Akimoto et al., *Health* 10:1159 (2018) |
| 528 Hz / 432 Hz « guérison » au sens médical | **Non démontré** | *The Conversation* / méta-revue music psychology 2025 |

**Ce qu'on utilise** :
- **Battement binaural gamma** (40 Hz) sur porteuse 200 Hz pour l'émission
  « tonique » (Nature 2025) — confirmé EEG comme entraînement.
- **Battement binaural alpha** (10 Hz) sur porteuse 200 Hz pour l'émission
  « apaisée » — bande alpha = relaxation éveillée bien établie.
- **Tonalité à 528 Hz** comme couche douce (pilote Akimoto 2018) — pas comme
  promesse thérapeutique, comme texture sonore informée.
- **Battement isochrone à 7.83 Hz** (Schumann) sur porteuse 256 Hz pour
  « ancrage » — fréquence corrélée EEG (Persinger 2016).

**Ce qu'on ne prétend pas** : guérir, traiter, ou « accorder ses cellules à
l'univers ». Le langage UI est strictement « sensation », « accompagnement »,
« mini-rituel ».

---

## 5. Capacités matérielles iPhone 16 Pro Max — ce qu'on peut *vraiment* utiliser

L'utilisateur cible un iPhone 16 Pro Max (puce **A18 Pro**, écran OLED LTPO
ProMotion 120 Hz, second-gen Taptic Engine, IMU 6 axes Bosch, baromètre,
Dual-camera Pro avec capteur 48 MP + télé 5x). Comme on livre l'app via
**Capacitor** (WKWebView + plugins natifs, pas Safari générique), on a accès
à bien plus de capteurs que dans le simple navigateur. Voici l'inventaire
réel et ce que le compte Apple **gratuit** (signature 7 jours via Sideloadly)
autorise sans entitlement payant.

| Capteur / émetteur | Présent sur 16 Pro Max | Capacitor + compte gratuit ? |
|---|---|---|
| Accéléromètre 3 axes (Bosch BMI270) | Oui | **Oui** — `DeviceMotionEvent` après `requestPermission()` iOS 13+ |
| Gyroscope 3 axes | Oui | **Oui** — `DeviceOrientationEvent` après permission |
| Magnétomètre (boussole) | Oui | Partiel — `alpha` (cap) exposé, pas la valeur µT calibrée |
| Baromètre | Oui | Non (pas d'API web ni plugin Capacitor stable) |
| Capteur de proximité / luminosité ambiante | Oui | Non (réservé OS) |
| Caméra grand-angle + télé 5x + ultra grand-angle | Oui | Oui via `getUserMedia` (entitlement gratuit, prompt utilisateur) |
| Micro multi-array | Oui | Oui via `getUserMedia` audio |
| Scanner LiDAR | Oui | **Non** (ARKit, refactor natif majeur) |
| Puce U2 (Ultra-Wideband 2ᵉ gén) | Oui | **Non** (entitlement Apple dédié) |
| NFC (lecture/écriture) | Oui | **Non** (entitlement « NFC Tag Reading » = payant) |
| Émetteurs radio (5G, Wi-Fi 7, Bluetooth 5.3, UWB) | Oui | **Non** (aucun accès direct app) |
| Taptic Engine 2ᵉ gén (CoreHaptics) | Oui | **Oui** — `@capacitor/haptics` (impact/notification/selection) |
| Speaker + écouteurs / AirPods | Oui | **Oui** — Web Audio API jusqu'à 192 kHz |
| Affichage OLED ProMotion 120 Hz | Oui | **Oui** — `requestAnimationFrame` cadence 120 Hz |
| **Action Button** (16 Pro Max) | Oui | Configurable utilisateur côté iOS, pas pilotable par l'app sans entitlement |
| **Camera Control button** (16 Pro Max) | Oui | Idem — pilotage app = entitlement payant |
| Stockage chiffré (KeyChain via UserDefaults) | Oui | **Oui** — `@capacitor/preferences` (KeyChain-backed) |

**Conclusions opérationnelles pour l'app** :
1. **Audio** — canal le plus dense : Web Audio API + binauraux + isochrones +
   bourdon 528 Hz. Casque/écouteurs requis pour les binauraux.
2. **Haptique** — désormais **vraie haptique CoreHaptics** via `@capacitor/haptics`,
   pas `navigator.vibrate` (qui n'existe pas sur iOS). On déclenche un
   `Haptics.impact()` à l'iso-Hz toute la durée de l'émission.
3. **Visuel** — halo plein écran pulsé à la fréquence du signal, propulsé par
   `requestAnimationFrame` qui sature à 120 Hz sur ProMotion.
4. **Mouvement** — l'utilisateur accorde une fois la permission `NSMotionUsageDescription`,
   et l'app **mixe les bytes flottants des dernières frames
   accéléro/gyro/orientation dans le seed entropique** via XOR. Concrètement :
   même si l'on rejouait la réponse ANU, la signature changerait suivant
   comment l'utilisateur tient son téléphone. C'est utilisé dans le mode
   « Recevoir » comme dans le mode « Émettre ».
5. **Clé Mistral** — stockée localement dans `@capacitor/preferences`
   (iOS adossé à `UserDefaults`, soutenu par le KeyChain pour les valeurs
   sensibles). Jamais envoyée ailleurs qu'à `api.mistral.ai`.
6. **LiDAR, U2, NFC, Action Button programmatique** — inaccessibles sans
   payer le programme développeur. Pas de bricolage.

### Pourquoi pas Push, HealthKit, App Groups, etc. ?

Les entitlements suivants nécessitent un Apple Developer Program payant ou
au moins un teamID provisionné par Apple, donc **impossibles** avec un
compte gratuit signé via Sideloadly :
- Push Notifications (APNs)
- HealthKit
- App Groups (partage entre apps de la même équipe)
- Background fetch / processing
- Sign in with Apple
- iCloud / CloudKit
- NFC Tag Reading / Background Tag Reading
- U1/U2 Nearby Interaction
- Associated Domains (universal links)

L'app est conçue pour fonctionner **sans aucun de ces entitlements**. Tout
tient dans la sandbox standard.

### Distribution gratuite avec Sideloadly

- L'app est compilée **non signée** sur GitHub Actions (`macos-latest`, gratuit).
- L'utilisateur télécharge l'IPA depuis l'onglet *Actions* du dépôt.
- Sideloadly (gratuit, macOS/Windows) re-signe le binaire avec l'Apple ID
  gratuit de l'utilisateur. Le bundle ID est rebadgé automatiquement pour
  éviter le conflit avec d'autres apps signées par le même Apple ID.
- Le certificat dure **7 jours**. Au bout de 7 jours, on relance Sideloadly
  qui ré-signe sans réinstaller — le `Preferences` (chat history + clé
  Mistral) survit.
- Limite Apple : **3 apps sideloadées simultanément** par Apple ID gratuit.

---

## 6. Synthèse — l'algorithme retenu

Le **Studio d'intention** est un chat émetteur · récepteur, en single-page :

1. **L'utilisateur écrit** une intention courte ou une question dans un champ
   conversationnel (UX comme ChatGPT, instinctif).
2. **Émetteur** — quand l'utilisateur envoie, on lance *en parallèle* tous les
   canaux exploitables :
   - Échantillonnage de 32 bytes de bruit IMU (CoreMotion : accéléro + gyro
     + orientation + timestamp ms) puis tirage d'entropie ANU QRNG (32 octets)
     XOR avec les bytes IMU → archétype + signature SHA-256.
   - Audio Web Audio API : binaural (porteuse + offset choisi par
     l'archétype : alpha 10 Hz / gamma 40 Hz / theta-Schumann 7.83 Hz),
     enveloppe ADSR douce, optionnellement bourdon 528 Hz à -22 dB.
   - Halo visuel : pulsation à la même fréquence que la couche audio,
     cadencée par `requestAnimationFrame` (jusqu'à 120 Hz sur ProMotion).
   - **Haptique CoreHaptics** : `Haptics.impact()` toutes les `1/isoHz`
     secondes pendant `duration_s`. Synchronisé avec l'iso-LFO.
   - Mistral (si clé locale présente) : génère un message d'affirmation
     personnalisé qui *cite* l'intention de l'utilisateur. Sinon → texte
     d'archétype curé.
3. **Récepteur** — l'utilisateur clique « Recevoir » : on relance une mesure
   d'entropie ANU **indépendante**, mixée à un nouveau snapshot CoreMotion,
   on tire un archétype, Mistral le formule comme une « lecture du signal »
   (sans prédiction d'avenir).
4. **Tout est non-bloquant** : les API peuvent rater (Mistral KO, ANU KO,
   AudioContext suspendu, permission Motion refusée) → fallback gracieux à
   chaque étage. Le chat continue de fonctionner.

L'UX est **un fil de messages** (intention envoyée → réponse reçue), comme
un journal de bord conversationnel. Le chat est persisté localement
(`@capacitor/preferences` → `UserDefaults` iOS) entre les sessions.

---

## 7. Ce qu'on N'a PAS retenu (et pourquoi)

- **« Champ morphique » de Sheldrake** — pas de support expérimental, écarté.
- **« Loi d'attraction »** — claim non testable, hors science, écarté.
- **Cristaux / radiations « scalaires » / orgone** — non démontrés.
- **Prédire l'avenir avec un dé quantique** — biais d'interprétation, contraire
  à la causalité. On peut *journaler*, pas *prédire*.
- **Frequencies « qui guérissent l'ADN » (528 Hz)** — confusion avec mesures
  réelles ; l'étude Akimoto montre une baisse de cortisol, pas un effet ADN.
  Garder le 528 Hz comme texture, pas comme claim.
- **Magnétomètre du téléphone pour mesurer « les énergies »** — non accessible
  en Web et l'amplitude reste celle du champ magnétique terrestre quoi qu'on
  fasse.

---

## Bibliographie compacte

1. Symul T, Assad SM, Lam PK. Real-time demonstration of high-bitrate
   quantum random number generation with coherent laser light. *Appl Phys
   Lett.* 2011;98(23):231103.
2. Bell J. On the Einstein-Podolsky-Rosen paradox. *Physics.*
   1964;1(3):195-200.
3. Aspect A, Grangier P, Roger G. Experimental tests of Bell's inequalities
   using time-varying analyzers. *Phys Rev Lett.* 1982;49(25):1804-1807.
4. Schumann WO. Über die strahlungslosen Eigenschwingungen einer leitenden
   Kugel, die von einer Luftschicht und einer Ionosphärenhülle umgeben ist.
   *Z Naturforsch A.* 1952;7:149-154.
5. Saroka KS, Persinger MA. Quantitative evidence for direct effects
   between Earth-ionosphere Schumann resonances and human cerebral cortical
   activity. *Int Lett Chem Phys Astron.* 2014;39:166-194.
6. Persinger MA. Similar spectral power densities within the Schumann
   resonance and a large population of QEEG profiles. *PLOS ONE.*
   2016;11(1):e0146595.
7. Oster G. Auditory beats in the brain. *Sci Am.* 1973;229(4):94-102.
8. Garcia-Argibay M, et al. A parametric investigation of binaural beats
   for brain entrainment and enhancing sustained attention. *Sci Rep.*
   2025;15:5732.
9. Akimoto K, Hu A, Yamaguchi T, Kobayashi H. Effect of 528 Hz music on
   the endocrine system and autonomic nervous system. *Health.*
   2018;10(9):1159-1170.
10. Radin D, Wahbeh H, Michel L, Delorme A. Commentary on the Radin
    double-slit experiment. *Front Psychol.* 2020;11:726.
11. Milojević T, Elliott MA. The causal influence of conscious engagement
    on photonic behavior: a review. *Prog Brain Res.* 2023;280:1-16.
