"""Small offline synthesizer to audition the exact note events without a DAW."""

from pathlib import Path
import wave

import numpy as np

from sequencer import NoteEvent, SequenceConfig, TICKS_PER_BEAT


def write_preview(path: Path, tracks: dict[str, list[NoteEvent]], config: SequenceConfig) -> Path:
    rate = 22050
    seconds_per_tick = 60 / config.bpm / TICKS_PER_BEAT
    length = config.duration_seconds
    if length > 300:
        raise ValueError("Audio previews are limited to five minutes; reduce steps or repeats.")
    ambient = config.mode == "ambient"
    audio = np.zeros((int((length + (1.2 if ambient else 0.4)) * rate), 2), dtype=np.float64)
    for notes in tracks.values():
        for note in notes:
            duration = note.duration * seconds_per_tick
            release = 0.8 if ambient else (0.08 if note.channel == 0 else 0.16)
            t = np.arange(int((duration + release) * rate)) / rate
            frequency = 440 * 2 ** ((note.note - 69) / 12)
            tone = np.zeros_like(t)
            # Band-limited additive tones avoid the aliasing of a raw sawtooth.
            harmonics = min(4 if ambient else (12 if note.channel == 0 else 8),
                            int((rate / 2 - 1) / frequency))
            for harmonic in range(1, harmonics + 1):
                decay = 0.05 if ambient else (5 if note.channel == 0 else 3)
                brightness = np.exp(-t * harmonic * decay)
                tone += np.sin(2 * np.pi * frequency * harmonic * t) * brightness / harmonic**(2 if ambient else 1)
            attack = max(1e-4, min(0.35, duration / 3)) if ambient else 0.005
            envelope = np.minimum(t / attack, 1) * np.exp(-t * (0.035 if ambient else 2))
            envelope *= np.clip((duration + release - t) / release, 0, 1)
            gain = (0.25 if note.channel == 0 else 0.18) if ambient else 0.3
            tone *= envelope * note.velocity / 127 * gain
            start = round(note.start * seconds_per_tick * rate)
            size = min(len(tone), len(audio) - start)
            pan = (0.8, 0.65) if note.channel == 0 else (0.6, 0.85)
            audio[start:start + size] += tone[:size, None] * np.asarray(pan)
    if ambient:
        dry = audio.copy()
        for delay, gain in ((0.33, 0.16), (0.67, 0.08)):
            offset = round(delay * rate)
            audio[offset:] += dry[:-offset, ::-1] * gain
    peak = float(np.max(np.abs(audio)))
    if peak > 0.95:
        audio *= 0.95 / peak
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "wb") as output:
        output.setnchannels(2)
        output.setsampwidth(2)
        output.setframerate(rate)
        output.writeframes((audio * 32767).astype("<i2").tobytes())
    return path
