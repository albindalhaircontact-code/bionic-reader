"""Tests for the wave / quantum-entropy intention module.

These tests run **offline** by default — they don't hit the ANU QRNG
service or the Mistral API. We test the deterministic parts:
- archetype picker is a uniform function of bytes
- fallback CSPRNG path returns valid bytes
- signature hashing is stable
- emit / receive run without the optional LLM (returns archetype reflection)
"""
from __future__ import annotations

import asyncio
import os

import pytest

from app.quantum import (
    ARCHETYPES,
    BAND_RECIPES,
    EmitRequest,
    ReceiveRequest,
    _entropy_signature,
    _pick_archetype,
    _wave_recipe_for,
    emit,
    fetch_entropy,
    receive,
)


def test_archetype_picker_is_uniform_on_simple_bytes() -> None:
    # 0x00 should map to archetype 0; high entropy should land somewhere mid-range.
    a = _pick_archetype(b"\x00\x00\x00\x00\x00")
    assert a["code"] == "01"

    b = _pick_archetype(b"\xff\xff\xff\xff\x00")
    assert b in ARCHETYPES


def test_signature_is_stable() -> None:
    s1 = _entropy_signature(b"hello-world")
    s2 = _entropy_signature(b"hello-world")
    assert s1 == s2
    assert len(s1.split("-")) == 3


def test_signature_changes_with_input() -> None:
    s1 = _entropy_signature(b"a")
    s2 = _entropy_signature(b"b")
    assert s1 != s2


def test_fetch_entropy_offline_falls_back() -> None:
    """If the test runner has no network or ANU is blocked, we still get bytes."""

    async def _run() -> None:
        result = await fetch_entropy(8)
        assert len(bytes.fromhex(result.bytes_hex)) == 8
        assert result.source in {"anu_qrng", "os_csprng"}

    asyncio.run(_run())


@pytest.mark.skipif(
    bool(os.environ.get("MISTRAL_API_KEY")),
    reason="MISTRAL_API_KEY set — skipping fallback test",
)
def test_emit_without_llm_uses_archetype_reflection() -> None:
    async def _run() -> None:
        s = await emit(EmitRequest(intention="Tester la cohérence du système."))
        assert s.archetype["name"]
        assert s.used_llm is False
        assert "intention" in s.message.lower() or s.archetype["reflection"] in s.message

    asyncio.run(_run())


def test_receive_returns_an_archetype() -> None:
    async def _run() -> None:
        s = await receive(ReceiveRequest(question=""))
        assert s.archetype["code"]
        assert s.message

    asyncio.run(_run())


def test_every_archetype_has_a_band_recipe() -> None:
    """Every archetype's `band` field must map to a known BAND_RECIPES key."""
    for a in ARCHETYPES:
        band = a.get("band")
        assert band in BAND_RECIPES, f"archetype {a['code']} uses unknown band {band!r}"


def test_wave_recipe_includes_carrier_and_offset() -> None:
    """The recipe returned to the client must contain everything Web Audio needs."""
    a = ARCHETYPES[0]  # Patience, alpha
    recipe = _wave_recipe_for(a, b"\x00" * 32)
    for key in (
        "carrier_hz",
        "binaural_offset_hz",
        "isochronic_hz",
        "visual_hz",
        "bourdon_hz",
        "bourdon_gain_db",
        "duration_s",
        "band",
        "label",
    ):
        assert key in recipe, f"missing recipe field: {key}"
    assert recipe["band"] == "alpha"
    assert recipe["binaural_offset_hz"] == 10.0


def test_schumann_band_is_not_jittered() -> None:
    """7.83 Hz must stay exact — that's the whole point of the Schumann band."""
    schumann_archetype = next(a for a in ARCHETYPES if a["band"] == "schumann")
    r1 = _wave_recipe_for(schumann_archetype, b"\x00" * 32)
    r2 = _wave_recipe_for(schumann_archetype, b"\xff" * 32)
    assert r1["carrier_hz"] == r2["carrier_hz"] == 256.0
    assert r1["isochronic_hz"] == r2["isochronic_hz"] == 7.83


def test_emit_returns_recipe() -> None:
    """emit() must include a fully-formed recipe so the client can play it."""

    async def _run() -> None:
        s = await emit(EmitRequest(intention="Test recipe inclusion."))
        assert s.recipe.binaural_offset_hz > 0
        assert s.recipe.carrier_hz > 0
        assert s.recipe.bourdon_hz == 528.0
        assert s.recipe.duration_s > 0
        assert s.mode == "emit"

    asyncio.run(_run())
