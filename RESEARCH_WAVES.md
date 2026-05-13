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

## 5. Capacités matérielles iPhone 13 Pro Max — ce qu'on peut *vraiment* utiliser depuis Safari

L'utilisateur a un iPhone 13 Pro Max. Voici l'inventaire technique réel
(Apple support 111870) et ce que le navigateur expose :

| Capteur / émetteur | Présent sur l'appareil | Accessible depuis Safari Web ? |
|---|---|---|
| Accéléromètre 3 axes | Oui | **Oui** (DeviceMotion, après permission iOS 13+) |
| Gyroscope 3 axes | Oui | **Oui** (DeviceOrientation, après permission) |
| Magnétomètre (boussole) | Oui | Partiel (alpha brut, pas la valeur calibrée µT) |
| Baromètre | Oui | Non (pas d'API web) |
| Capteur de proximité / luminosité ambiante | Oui | Non (pas d'API web utile) |
| Caméra grand-angle + télé + ultra grand-angle | Oui | Oui via `getUserMedia` |
| Scanner LiDAR | Oui | **Non** (réservé apps natives ARKit) |
| Puce U1 (Ultra-Wideband, 6.24-8.24 GHz) | Oui | **Non** (réservé apps natives, AirTag/HandOff) |
| NFC (lecture en arrière-plan) | Oui | Non (Web NFC = Android Chrome seulement) |
| Émetteurs radio (cellulaire 5G, Wi-Fi 6, Bluetooth 5.0, UWB) | Oui | **Non** (aucun accès direct) |
| Taptic Engine (moteur haptique 230 Hz) | Oui | **Non** (`navigator.vibrate` *n'est pas implémenté sur Safari iOS*) |
| Speaker + écouteurs / AirPods | Oui | **Oui** (Web Audio API, jusqu'à 192 kHz) |
| Affichage OLED ProMotion 120 Hz | Oui | **Oui** (peut être piloté à 120 Hz via `requestAnimationFrame`) |

**Conclusions opérationnelles** :
1. **Le canal audio est le seul canal vraiment exploitable** sur iPhone Safari.
   On y met l'effort principal : Web Audio API + binauraux + isochrones + 528 Hz.
   Casque/écouteurs requis pour les binauraux.
2. **Le canal visuel** (halo pulsé à fréquence Schumann) marche partout, gratis.
3. **Le canal haptique** marche sur Android Chrome mais pas iOS Safari. On
   l'implémente quand même (détection feature) avec un fallback gracieux.
4. **Mouvement** : si l'utilisateur accorde la permission, on peut utiliser
   l'amplitude du mouvement du téléphone comme entropie additionnelle
   (« main qui tremble doucement » lors de l'émission). Optionnel, hors v1.
5. **LiDAR, U1, NFC, Magnétomètre fin** : inaccessibles en Web. Pas de
   bricolage pour faire semblant.

---

## 6. Synthèse — l'algorithme retenu

Le **Studio d'intention** est désormais un chat émetteur · récepteur :

1. **L'utilisateur écrit** une intention courte ou une question dans un champ
   conversationnel (UX comme ChatGPT, instinctif).
2. **Émetteur** — quand l'utilisateur envoie, on lance *en parallèle* tous les
   canaux exploitables :
   - Tirage d'entropie ANU QRNG (32 octets) → archétype + signature
   - Audio Web Audio API : binaural (porteuse + offset choisi par
     l'archétype : alpha 10 Hz / gamma 40 Hz / theta-Schumann 7.83 Hz),
     enveloppe ADSR douce, optionnellement bourdon 528 Hz à -18 dB
   - Halo visuel : pulsation à la même fréquence que la couche audio
   - Mistral (si clé présente) : génère un message d'affirmation
     personnalisé qui *cite* l'intention de l'utilisateur
3. **Récepteur** — l'utilisateur clique « Recevoir » : on relance une mesure
   d'entropie ANU indépendante, on tire un archétype, Mistral le formule
   comme une « lecture du signal » (sans prédiction d'avenir).
4. **Tout est non-bloquant** : les API peuvent rater (Mistral KO, ANU KO,
   AudioContext suspendu) → fallback gracieux à chaque étage. Le chat
   continue de fonctionner.

L'UX est **un fil de messages** (intention envoyée → réponse reçue), comme
un journal de bord conversationnel. Beaucoup plus instinctif que deux
onglets.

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
