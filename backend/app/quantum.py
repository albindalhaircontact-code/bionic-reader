"""Wave / quantum-entropy intention studio — the émetteur · récepteur engine.

This module powers the **Studio d'intention** chat. The architecture has two
clear honest layers:

1.  **Real physical randomness.** We fetch raw bytes from ANU's Quantum
    Random Number Generator (vacuum-fluctuation interferometry, Symul et
    al., *Appl Phys Lett* 2011) and, if offline, fall back to the OS
    kernel CSPRNG (`secrets.token_bytes`). The entropy decides which
    archetype is drawn and seeds the wave parameters for the client.

2.  **Symbolic interpretation.** The archetype is one of 22 hand-curated
    reflective prompts (think tarot major arcana, not horoscope). The
    optional Mistral layer rewrites the prompt as a short personalised
    affirmation that *cites the user's intention*, never as prophecy.

The backend also returns a **wave recipe** (binaural-beat offset, carrier
frequency, isochronic pulse, visual halo Hz) so the client can spin up
the Web Audio API + visual loop in parallel — that's the "tout en même
temps" channel orchestration the user asked for.

References for every retained parameter live in `RESEARCH_WAVES.md`. The
rule of thumb: if a Hz value is hard-coded here, it has at least one
peer-reviewed publication backing the *frequency* (not necessarily the
claimed effect — that nuance is also documented).
"""
from __future__ import annotations

import asyncio
import hashlib
import logging
import os
import secrets
import time
from typing import Literal

import httpx
from pydantic import BaseModel, Field

logger = logging.getLogger(__name__)


# ---------------------------------------------------------------------------
# Entropy sources
# ---------------------------------------------------------------------------

ANU_URL = "https://qrng.anu.edu.au/API/jsonI.php"
ANU_TIMEOUT_S = 4.0


class EntropyResult(BaseModel):
    """Raw entropy bytes plus their provenance."""

    bytes_hex: str
    source: Literal["anu_qrng", "os_csprng"]
    timestamp: float
    note: str


async def fetch_entropy(num_bytes: int = 32) -> EntropyResult:
    """Try ANU QRNG, fall back to local CSPRNG.

    `num_bytes` is clipped to [4, 256].
    """
    n = max(4, min(256, num_bytes))
    try:
        async with httpx.AsyncClient(timeout=ANU_TIMEOUT_S) as client:
            r = await client.get(ANU_URL, params={"length": n, "type": "uint8"})
            r.raise_for_status()
            payload = r.json()
            if payload.get("success") and isinstance(payload.get("data"), list):
                raw = bytes(int(x) & 0xFF for x in payload["data"])
                if len(raw) == n:
                    return EntropyResult(
                        bytes_hex=raw.hex(),
                        source="anu_qrng",
                        timestamp=time.time(),
                        note=(
                            "Entropie issue de fluctuations du vide quantique "
                            "(laboratoire ANU, mesurées par interférométrie cohérente)."
                        ),
                    )
    except Exception as exc:  # noqa: BLE001
        logger.info("ANU QRNG unavailable, falling back to OS CSPRNG: %s", exc)

    raw = secrets.token_bytes(n)
    return EntropyResult(
        bytes_hex=raw.hex(),
        source="os_csprng",
        timestamp=time.time(),
        note=(
            "Entropie système (kernel CSPRNG). Le serveur quantique ANU "
            "était indisponible — la randomness reste cryptographiquement saine."
        ),
    )


# ---------------------------------------------------------------------------
# Symbolic archetypes
# ---------------------------------------------------------------------------
#
# Each archetype has a code, a noun, a short reflection, a "tone", and a
# `band` — the family of EEG / Schumann frequency that resonates with it.
# The client uses `band` to pick concrete oscillator parameters.

ARCHETYPES: list[dict[str, str]] = [
    {"code": "01", "name": "Patience",          "tone": "calm",   "band": "alpha",   "reflection": "Ce qui doit germer ne se précipite pas. Reviens demain avec plus de douceur."},
    {"code": "02", "name": "Courage",           "tone": "fire",   "band": "gamma",   "reflection": "L'action que tu redoutes contient l'information dont tu as besoin."},
    {"code": "03", "name": "Clarté",            "tone": "air",    "band": "beta",    "reflection": "Pose la question à voix haute. Le brouillard se dissipe quand on l'articule."},
    {"code": "04", "name": "Ancrage",           "tone": "earth",  "band": "schumann","reflection": "Reviens à ton corps. Le sol existe sous tes pieds en ce moment précis."},
    {"code": "05", "name": "Mouvement",         "tone": "fire",   "band": "gamma",   "reflection": "Une petite action vaut un grand plan. Choisis le premier pas, pas le meilleur."},
    {"code": "06", "name": "Repos",             "tone": "water",  "band": "theta",   "reflection": "L'arc qui ne se détend jamais perd sa flèche. Pause n'est pas paresse."},
    {"code": "07", "name": "Attention",         "tone": "air",    "band": "beta",    "reflection": "Le détail que tu as ignoré est probablement la clef."},
    {"code": "08", "name": "Joie simple",       "tone": "calm",   "band": "alpha",   "reflection": "Cherche ce qui a souri en toi cette semaine, même brièvement. Suis-le."},
    {"code": "09", "name": "Limite",            "tone": "earth",  "band": "schumann","reflection": "Un « non » net est plus généreux qu'un « oui » épuisé. À qui dois-tu dire non ?"},
    {"code": "10", "name": "Confiance",         "tone": "water",  "band": "alpha",   "reflection": "Tu as déjà traversé une situation comparable. Souviens-toi comment."},
    {"code": "11", "name": "Curiosité",         "tone": "air",    "band": "beta",    "reflection": "Approche le problème comme un enfant — sans hypothèse, juste regarder."},
    {"code": "12", "name": "Présence",          "tone": "calm",   "band": "alpha",   "reflection": "Trois respirations conscientes : voilà ta seule tâche pour les 30 prochaines secondes."},
    {"code": "13", "name": "Gratitude",         "tone": "water",  "band": "alpha",   "reflection": "Nomme trois choses qui t'ont aidé aujourd'hui — y compris ce qui n'a pas l'air important."},
    {"code": "14", "name": "Lâcher prise",      "tone": "water",  "band": "theta",   "reflection": "Ce que tu retiens trop fort fuit entre tes doigts. Desserre une seconde."},
    {"code": "15", "name": "Discernement",      "tone": "air",    "band": "beta",    "reflection": "Toutes les options ne se valent pas. Élimine d'abord, choisis ensuite."},
    {"code": "16", "name": "Recommencer",       "tone": "fire",   "band": "gamma",   "reflection": "L'erreur passée n'a aucun droit de vote sur la décision présente."},
    {"code": "17", "name": "Honnêteté",         "tone": "earth",  "band": "schumann","reflection": "Qu'est-ce que tu sais mais que tu refuses encore de te dire ?"},
    {"code": "18", "name": "Lenteur",           "tone": "calm",   "band": "theta",   "reflection": "Ralentis exprès. Tu vas voir ce que la vitesse cachait."},
    {"code": "19", "name": "Confiance en soi",  "tone": "fire",   "band": "gamma",   "reflection": "Tu n'as pas besoin de permission. Personne ne te la donnera jamais entièrement."},
    {"code": "20", "name": "Tendresse",         "tone": "water",  "band": "alpha",   "reflection": "Parle-toi comme à un ami que tu aimes. Pas comme à un employé en retard."},
    {"code": "21", "name": "Lumière",           "tone": "calm",   "band": "alpha",   "reflection": "Cherche un endroit lumineux. Bouge ton corps de cinq mètres. Recommence à penser."},
    {"code": "22", "name": "Symbole",           "tone": "air",    "band": "theta",   "reflection": "Ton inconscient parle en images. Note la première image qui apparaît."},
]


def _pick_archetype(entropy: bytes) -> dict[str, str]:
    """Map entropy to one of the archetypes uniformly."""
    if not entropy:
        return ARCHETYPES[0]
    n = len(ARCHETYPES)
    idx = int.from_bytes(entropy[:4], "big") % n
    return ARCHETYPES[idx]


def _entropy_signature(entropy: bytes) -> str:
    """A short, stable, human-readable fingerprint."""
    h = hashlib.sha256(entropy).hexdigest()
    return f"{h[:4]}-{h[4:8]}-{h[8:12]}"


# ---------------------------------------------------------------------------
# Wave recipe — what the client should actually play
# ---------------------------------------------------------------------------
#
# Each band maps to a concrete set of physical parameters. These values are
# **research-justified** (see RESEARCH_WAVES.md §3 §4) :
#
#   - theta (5-8 Hz)      → relaxation profonde, méditation
#   - schumann (7.83 Hz)  → fondamentale Terre-ionosphère, corrélée à l'EEG
#                           dans les études de Persinger (PLOS ONE 2016)
#   - alpha (8-12 Hz)     → relaxation éveillée, classique
#   - beta (15-25 Hz)     → vigilance, attention
#   - gamma (35-45 Hz)    → engagement cognitif, BB gamma confirmés EEG
#                           dans Garcia-Argibay et al. (Sci Rep 2025)
#
# Carriers picked between 180 and 280 Hz so the binaural offset (≤ 45 Hz)
# stays well-perceived as a single fused pitch (binaural BB sweet spot
# 200-440 Hz, Oster 1973).

BAND_RECIPES: dict[str, dict[str, float | str]] = {
    "theta": {
        "carrier_hz": 200.0,
        "binaural_offset_hz": 6.0,
        "isochronic_hz": 6.0,
        "visual_hz": 6.0,
        "label": "θ — relaxation profonde",
    },
    "schumann": {
        "carrier_hz": 256.0,
        "binaural_offset_hz": 7.83,
        "isochronic_hz": 7.83,
        "visual_hz": 7.83,
        "label": "S — résonance Schumann 7.83 Hz",
    },
    "alpha": {
        "carrier_hz": 220.0,
        "binaural_offset_hz": 10.0,
        "isochronic_hz": 10.0,
        "visual_hz": 10.0,
        "label": "α — relaxation éveillée",
    },
    "beta": {
        "carrier_hz": 240.0,
        "binaural_offset_hz": 18.0,
        "isochronic_hz": 18.0,
        "visual_hz": 9.0,
        "label": "β — attention soutenue",
    },
    "gamma": {
        "carrier_hz": 200.0,
        "binaural_offset_hz": 40.0,
        "isochronic_hz": 40.0,
        "visual_hz": 10.0,
        "label": "γ — engagement cognitif",
    },
}


def _wave_recipe_for(archetype: dict[str, str], entropy: bytes) -> dict[str, object]:
    """Produce the WaveRecipe a client should render.

    Picks the band's base recipe, then jitters the carrier by ±4 Hz using
    the entropy so consecutive emissions on the same archetype don't sound
    identical. The Schumann band is *not* jittered — we want the 7.83 Hz
    fundamental exact.
    """
    band = str(archetype.get("band", "alpha"))
    recipe = dict(BAND_RECIPES.get(band, BAND_RECIPES["alpha"]))
    if band != "schumann" and len(entropy) >= 8:
        jitter = (entropy[4] / 255.0 - 0.5) * 8.0
        recipe["carrier_hz"] = round(float(recipe["carrier_hz"]) + jitter, 2)
    # Always include the 528 Hz texture as a quiet bourdon (Akimoto 2018).
    recipe["bourdon_hz"] = 528.0
    recipe["bourdon_gain_db"] = -22.0
    recipe["duration_s"] = 12.0
    recipe["band"] = band
    return recipe


# ---------------------------------------------------------------------------
# Optional Mistral creative layer
# ---------------------------------------------------------------------------

MISTRAL_URL = "https://api.mistral.ai/v1/chat/completions"
MISTRAL_MODEL = os.environ.get("MISTRAL_MODEL", "mistral-small-latest")
MISTRAL_TIMEOUT_S = 12.0


async def _refine_with_mistral(
    intention: str,
    archetype: dict[str, str],
    mode: Literal["emit", "receive"],
    history: list[dict[str, str]] | None = None,
) -> str | None:
    """Ask Mistral to produce a short personalised affirmation.

    Returns `None` on any failure (missing key, network error, parse error)
    so the caller can fall back to the static archetype reflection.

    The prompt explicitly forbids any pseudo-scientific or fortune-telling
    framing — the goal is a reflective, well-written micro-text.
    """
    key = os.environ.get("MISTRAL_API_KEY")
    if not key:
        return None

    if mode == "emit":
        system = (
            "Tu es un guide réflexif calme et lettré. L'utilisateur a écrit une "
            "intention dans un journal conversationnel. Tu reçois aussi un mot-archétype "
            "et sa réflexion associée. Réponds en 2 à 3 phrases (40-60 mots) en français, "
            "ton bienveillant et précis. Cite explicitement un ou deux mots de l'intention "
            "de l'utilisateur, pour qu'il sache que tu l'as lue. Pas de promesse magique, "
            "pas de prédiction, pas d'astrologie. Tu peux reformuler l'intention plus "
            "clairement et suggérer une micro-action concrète. "
            "Si un historique est fourni, tu peux y faire référence en une touche subtile."
        )
        user = (
            f"Intention de l'utilisateur : « {intention.strip()} »\n"
            f"Archétype tiré (fréquence {archetype.get('band', 'alpha')}) : "
            f"{archetype['name']} ({archetype['tone']})\n"
            f"Réflexion de base : {archetype['reflection']}\n"
            "Écris la réponse personnalisée."
        )
    else:
        system = (
            "Tu es un guide réflexif. L'utilisateur a posé une question intime ou "
            "demandé un signe dans un journal conversationnel. Tu reçois un archétype "
            "et sa réflexion. Réponds en 2 à 3 phrases (40-60 mots), comme un message "
            "bref et soigneux, en français. Reformule la question si nécessaire. Pas de "
            "prédiction de l'avenir, pas de jugement, pas de jargon mystique — seulement "
            "une invitation à prêter attention à un aspect de la situation. "
            "Cite un mot ou deux de la question pour montrer que tu as bien reçu."
        )
        user = (
            f"Question de l'utilisateur : « {intention.strip() or '(sans question explicite)'} »\n"
            f"Archétype tiré (fréquence {archetype.get('band', 'alpha')}) : "
            f"{archetype['name']} ({archetype['tone']})\n"
            f"Réflexion de base : {archetype['reflection']}\n"
            "Écris la réponse personnalisée."
        )

    messages: list[dict[str, str]] = [{"role": "system", "content": system}]
    # Keep only the last 6 turns to limit token usage.
    for turn in (history or [])[-6:]:
        role = turn.get("role")
        content = turn.get("content", "")
        if role in {"user", "assistant"} and content:
            messages.append({"role": role, "content": content})
    messages.append({"role": "user", "content": user})

    try:
        async with httpx.AsyncClient(timeout=MISTRAL_TIMEOUT_S) as client:
            resp = await client.post(
                MISTRAL_URL,
                headers={
                    "Authorization": f"Bearer {key}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": MISTRAL_MODEL,
                    "messages": messages,
                    "temperature": 0.6,
                    "max_tokens": 220,
                },
            )
            resp.raise_for_status()
            data = resp.json()
            choices = data.get("choices") or []
            if not choices:
                return None
            content = choices[0].get("message", {}).get("content", "").strip()
            return content or None
    except Exception as exc:  # noqa: BLE001
        logger.info("Mistral refinement failed (using fallback): %s", exc)
        return None


# ---------------------------------------------------------------------------
# Public API models
# ---------------------------------------------------------------------------


class ChatTurn(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=4000)


class EmitRequest(BaseModel):
    intention: str = Field(min_length=1, max_length=2000)
    history: list[ChatTurn] = Field(default_factory=list, max_length=20)


class ReceiveRequest(BaseModel):
    question: str = Field(default="", max_length=2000)
    history: list[ChatTurn] = Field(default_factory=list, max_length=20)


class WaveRecipe(BaseModel):
    band: str
    carrier_hz: float
    binaural_offset_hz: float
    isochronic_hz: float
    visual_hz: float
    bourdon_hz: float
    bourdon_gain_db: float
    duration_s: float
    label: str


class WaveSignal(BaseModel):
    archetype: dict[str, str]
    message: str
    signature: str
    source: Literal["anu_qrng", "os_csprng"]
    used_llm: bool
    timestamp: float
    recipe: WaveRecipe
    mode: Literal["emit", "receive"]


async def _build_signal(
    text: str,
    history: list[ChatTurn] | None,
    mode: Literal["emit", "receive"],
) -> WaveSignal:
    entropy = await fetch_entropy(32)
    raw = bytes.fromhex(entropy.bytes_hex)
    archetype = _pick_archetype(raw)
    recipe_dict = _wave_recipe_for(archetype, raw)
    history_list = [t.model_dump() for t in (history or [])]
    refined = await _refine_with_mistral(text, archetype, mode=mode, history=history_list)
    if refined:
        message = refined
    elif mode == "emit":
        message = (
            f"{archetype['reflection']} — "
            f"Rappel : ton intention reste « {text.strip()[:140]} »."
        )
    else:
        message = archetype["reflection"]
    return WaveSignal(
        archetype=archetype,
        message=message,
        signature=_entropy_signature(raw),
        source=entropy.source,
        used_llm=refined is not None,
        timestamp=entropy.timestamp,
        recipe=WaveRecipe(**recipe_dict),
        mode=mode,
    )


async def emit(req: EmitRequest) -> WaveSignal:
    """Send an intention. Returns a `WaveSignal` to confirm the emission."""
    return await _build_signal(req.intention, req.history, mode="emit")


async def receive(req: ReceiveRequest) -> WaveSignal:
    """Pull a signal — symbolic answer to an optional question."""
    return await _build_signal(req.question, req.history, mode="receive")


# Convenience sync wrappers used in tests where we don't want async machinery.
def emit_sync(req: EmitRequest) -> WaveSignal:
    return asyncio.run(emit(req))


def receive_sync(req: ReceiveRequest) -> WaveSignal:
    return asyncio.run(receive(req))
