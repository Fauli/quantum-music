"""Deterministic musical mapping: no random notes added after measurement."""

from dataclasses import dataclass
import math

from quantum_engine import split_outcome

TICKS_PER_BEAT = 480
STEP_TICKS = TICKS_PER_BEAT // 4
MODES = ("techno", "ambient")
PROGRESSIONS = ("static", "cycle")
ARRANGEMENTS = ("classic", "structured")
SCALES = {
    "minor": (0, 2, 3, 5, 7, 8, 10),
    "dorian": (0, 2, 3, 5, 7, 9, 10),
    "phrygian": (0, 1, 3, 5, 7, 8, 10),
}
ROOTS = {"C": 0, "C#": 1, "Db": 1, "D": 2, "D#": 3, "Eb": 3,
         "E": 4, "F": 5, "F#": 6, "Gb": 6, "G": 7, "G#": 8,
         "Ab": 8, "A": 9, "A#": 10, "Bb": 10, "B": 11}


@dataclass(frozen=True)
class SequenceConfig:
    steps: int = 8
    repeats: int = 4
    bpm: float | None = None
    root: str = "C"
    scale: str = "minor"
    swing: float = 0.0
    mode: str = "techno"
    spice: float = 0.35
    progression: str = "static"
    evolve: bool = False
    arrangement: str = "classic"
    density: float = 0.65
    variation: float = 0.3

    def __post_init__(self):
        if self.arrangement not in ARRANGEMENTS:
            raise ValueError("arrangement must be classic or structured")
        for name in ("density", "variation"):
            if not math.isfinite(getattr(self, name)) or not 0 <= getattr(self, name) <= 1:
                raise ValueError(f"{name} must be between 0 and 1")
        if self.mode not in MODES:
            raise ValueError("mode must be techno or ambient")
        if self.progression not in PROGRESSIONS:
            raise ValueError("progression must be static or cycle")
        if not math.isfinite(self.spice) or not 0 <= self.spice <= 1:
            raise ValueError("spice must be between 0 and 1")
        if self.bpm is None:
            object.__setattr__(self, "bpm", 72 if self.mode == "ambient" else 128)
        if not 1 <= self.steps <= 4096:
            raise ValueError("steps must be between 1 and 4096")
        if not 1 <= self.repeats <= 64:
            raise ValueError("repeats must be between 1 and 64")
        if not math.isfinite(self.bpm) or not 20 <= self.bpm <= 300:
            raise ValueError("bpm must be between 20 and 300")
        if not math.isfinite(self.swing) or not 0 <= self.swing <= 0.45:
            raise ValueError("swing must be between 0 and 0.45")
        if self.root not in ROOTS or self.scale not in SCALES:
            raise ValueError("Unknown root or scale.")

    @property
    def step_ticks(self) -> int:
        return 2 * TICKS_PER_BEAT if self.mode == "ambient" else STEP_TICKS

    @property
    def total_ticks(self) -> int:
        return self.steps * self.repeats * self.step_ticks

    @property
    def duration_seconds(self) -> float:
        return self.total_ticks / TICKS_PER_BEAT * 60 / self.bpm

    @property
    def required_shots(self) -> int:
        return self.steps * self.repeats if self.evolve else self.steps


@dataclass(frozen=True)
class NoteEvent:
    start: int
    duration: int
    note: int
    velocity: int
    channel: int
    step: int = 0
    measurement_index: int | None = None
    pitch_measurement_index: int | None = None
    explanation: str = ""


def sequence(bitstrings: list[str], width: int, config: SequenceConfig) -> dict[str, list[NoteEvent]]:
    if width not in range(4, 9):
        raise ValueError("each voice must have 4–8 bits")
    if len(bitstrings) < config.required_shots:
        raise ValueError(f"need at least {config.required_shots} shots for this arrangement")
    pattern = [split_outcome(bits, width) for bits in bitstrings[:config.required_shots]]
    if config.arrangement == "structured":
        from arrangement import structured_sequence
        return structured_sequence(pattern, width, config)
    if config.mode == "ambient":
        return _ambient_sequence(pattern, width, config)
    tracks: dict[str, list[NoteEvent]] = {"Quantum Bass": [], "Quantum Lead": []}
    scale = SCALES[config.scale]
    tonic = ROOTS[config.root]
    for step in range(config.steps * config.repeats):
        values = pattern[step % len(pattern)]
        start = step * STEP_TICKS + (round(STEP_TICKS * config.swing) if step % 2 else 0)
        for channel, (name, value) in enumerate(zip(tracks, values)):
            embellished = _embellish(value, step, channel, config.spice)
            pickup = embellished and step % 16 >= 14
            # A fixed downbeat anchors the groove. Other onsets use measured bit 3.
            if step % 4 and not value & 8 and not pickup:
                continue
            index = value & 7
            degree = (0, 0, 4, 2, 0, 6, 4, 7)[index] if channel == 0 else index
            degree += _harmony_offset(step, config)
            octave = 12 if width >= 7 and value & 64 else 0
            raw_pitch = (36 if channel == 0 else 60) + tonic + _scale_note(scale, degree)
            base_pitch = _fit_register(raw_pitch, 36, 50) if channel == 0 else _fit_register(raw_pitch, 60, 74)
            pitch = base_pitch + octave
            gate = 0.5 if width >= 5 and value & 16 else 0.8
            accent = 16 if width >= 6 and value & 32 else 0
            velocity = min(127, (100 if step % 4 == 0 else 82) + accent - 8 * channel)
            if embellished:
                velocity = max(35, velocity - (22 if pickup and not value & 8 else 6))
            ratchets = 2 if width >= 8 and value & 128 else 1
            ornament = embellished and channel == 1 and step % 4 == 3
            if ornament:
                ratchets = 2
            # Leave space before the next sixteenth, even on swung steps.
            available = min(STEP_TICKS, config.total_ticks - start)
            if step % 2:
                available = min(available, STEP_TICKS - round(STEP_TICKS * config.swing))
            for repeat in range(ratchets):
                offset = repeat * available // ratchets
                duration = max(1, int(available / ratchets * gate))
                note_pitch = pitch
                note_velocity = velocity
                if ornament and repeat == 1:
                    direction = 1 if value & 1 else -1
                    step_interval = _scale_note(scale, degree + direction) - _scale_note(scale, degree)
                    note_pitch = pitch + step_interval
                    note_velocity = max(35, velocity - 12)
                tracks[name].append(NoteEvent(start + offset, duration, note_pitch, note_velocity, channel, step))
    return tracks


def _scale_note(scale: tuple[int, ...], degree: int) -> int:
    size = len(scale)
    return scale[degree % size] + 12 * (degree // size)


def _fit_register(pitch: int, low: int, high: int) -> int:
    while pitch > high:
        pitch -= 12
    while pitch < low:
        pitch += 12
    return pitch


def _harmony_offset(step: int, config: SequenceConfig) -> int:
    if config.progression == "static":
        return 0
    # One bar per harmonic area in techno, two bars in ambient.
    span = 16 if config.mode == "techno" else 4
    return (0, 5, 2, 6)[(step // span) % 4]


def _embellish(value: int, step: int, channel: int, spice: float) -> bool:
    # A deterministic musical selection from measured pitch bits and position.
    # This is not an independent probability or another random-number source.
    rank = ((value & 7) * 5 + (step % 16) * 3 + channel * 7) % 16
    return rank < spice * 16


def _chord_inversions(chord: tuple[int, ...]) -> list[tuple[int, ...]]:
    """Generate ascending inversions without collapsing >1-octave extensions into the triad."""
    if chord[-1] - chord[0] < 12:
        return [tuple(chord[inv:] + tuple(note + 12 for note in chord[:inv]))
                for inv in range(len(chord))]
    core, extension = chord[:-1], chord[-1] % 12
    voicings = []
    for inv in range(len(core)):
        triad = tuple(core[inv:] + tuple(note + 12 for note in core[:inv]))
        top = triad[-1] + ((extension - triad[-1]) % 12 or 12)
        voicings.append(triad + (top,))
    return voicings


def _voicing_distance(notes: tuple[int, ...], previous: tuple[int, ...]) -> int:
    if len(notes) == len(previous):
        return sum(abs(a - b) for a, b in zip(notes, previous))
    short, long = (previous, notes) if len(previous) < len(notes) else (notes, previous)
    return min(
        sum(abs(a - b) for a, b in zip(short, long[:skip] + long[skip + 1:]))
        + min(abs(long[skip] - target) for target in short)
        for skip in range(len(long))
    )


def _close_voicing(chord: tuple[int, ...], previous: tuple[int, ...],
                   low: int = 48, high: int = 84) -> tuple[int, ...]:
    """Choose a chord inversion/octave with the least voice movement in [low, high]."""
    candidates = []
    for inverted in _chord_inversions(chord):
        notes = inverted
        while notes[0] >= low + 12:
            notes = tuple(note - 12 for note in notes)
        while notes[0] < low:
            notes = tuple(note + 12 for note in notes)
        while notes[-1] <= high:
            candidates.append(notes)
            notes = tuple(note + 12 for note in notes)
    if not candidates:
        notes = chord
        while notes[-1] > high:
            notes = tuple(note - 12 for note in notes)
        while notes[0] < low:
            notes = tuple(note + 12 for note in notes)
        candidates.append(notes)
    return min(candidates, key=lambda notes: (_voicing_distance(notes, previous), notes))


def _ambient_sequence(pattern: list[tuple[int, int]], width: int,
                      config: SequenceConfig) -> dict[str, list[NoteEvent]]:
    tracks: dict[str, list[NoteEvent]] = {"Quantum Bass": [], "Quantum Pad": []}
    scale = SCALES[config.scale]
    tonic = ROOTS[config.root]
    previous_bass = _fit_register(48 + tonic, 36, 51)
    previous_chord = (60 + tonic, 60 + tonic + scale[2], 60 + tonic + scale[4])

    for channel, name in enumerate(tracks):
        onsets = []
        for step in range(config.steps * config.repeats):
            value = pattern[step % len(pattern)][channel]
            # A zero trigger holds the previous harmony until the next onset.
            if step % 4 and not value & 8:
                continue
            start = step * config.step_ticks
            if step % 2:
                start += round(config.step_ticks * config.swing)
            degree = (value & 7) + _harmony_offset(step, config)
            octave = 12 if width >= 7 and value & 64 else 0
            if channel == 0:
                pitch_class = (tonic + _scale_note(scale, degree)) % 12
                pitch = min((note for note in range(36, 52) if note % 12 == pitch_class),
                            key=lambda note: (abs(note - previous_bass), note))
                previous_bass = pitch
                pitches = (pitch + octave,)
            else:
                intervals = (0, 2, 4)
                if _embellish(value, step, channel, config.spice):
                    # A fourth tone adds a diatonic seventh or ninth.
                    intervals += (6 if value & 1 else 8,)
                chord = tuple(60 + tonic + _scale_note(scale, degree + offset) for offset in intervals)
                previous_chord = _close_voicing(chord, previous_chord)
                pitches = tuple(note + octave for note in previous_chord)
                if width >= 8 and value & 128:
                    pitches = pitches[:-1] + (pitches[-1] + 12,)
                while pitches[-1] > 88 and pitches[0] - 12 >= 42:
                    pitches = tuple(note - 12 for note in pitches)
            gate = 0.6 if width >= 5 and value & 16 else 0.96
            accent = 8 if width >= 6 and value & 32 else 0
            velocity = (64 if channel == 0 else 52) + accent
            onsets.append((start, pitches, gate, velocity, step))
        for index, (start, pitches, gate, velocity, step) in enumerate(onsets):
            end = onsets[index + 1][0] if index + 1 < len(onsets) else config.total_ticks
            # Stop before the next chord, including shared pitches, to avoid
            # one chord's note-off cutting off a later chord's matching note.
            duration = max(1, int((end - start) * gate))
            tracks[name].extend(NoteEvent(start, duration, pitch, velocity, channel, step) for pitch in pitches)
    return tracks
