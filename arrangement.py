"""Phrase-aware music rules. Every choice is deterministic after measurement.

The QPU supplies paired bitstrings, not harmony or song structure. These rules
deliberately constrain them to make motifs, space, and contrasting sections.
"""

from sequencer import (NoteEvent, ROOTS, SCALES, STEP_TICKS, TICKS_PER_BEAT,
                       _close_voicing, _fit_register, _scale_note)


def sections(config):
    """Four sections on bar boundaries for arrangements of at least eight bars."""
    bars = config.total_ticks / (4 * TICKS_PER_BEAT)
    names = ("Establish", "Develop", "Space", "Return") if config.mode == "ambient" else (
        "Pulse", "Groove", "Break", "Lift")
    if bars < 8:
        return [{"name": names[1], "start": 0, "end": config.total_ticks, "index": 1}]
    starts = [int(bars * i / 4) * 4 * TICKS_PER_BEAT for i in range(4)] + [config.total_ticks]
    return [{"name": name, "start": starts[i], "end": starts[i + 1], "index": i}
            for i, name in enumerate(names)]


def section_at(step, config):
    tick = step * config.step_ticks
    return next(section for section in sections(config) if section["start"] <= tick < section["end"])


def harmony_at(step, config):
    if config.progression == "static":
        return 0
    bar = step * config.step_ticks // (4 * TICKS_PER_BEAT)
    # Techno holds a tonal center for two bars; ambient follows a gentler,
    # different harmonic path over four-bar spans.
    if config.mode == "ambient":
        return (0, 3, 5, 2)[(bar // 4) % 4]
    return (0, 0, 5, 6)[(bar // 2) % 4]


def structured_sequence(pattern, width, config):
    return _ambient(pattern, width, config) if config.mode == "ambient" else _techno(pattern, width, config)


def _techno(pattern, width, config):
    tracks = {"Quantum Bass": [], "Quantum Lead": []}
    scale, tonic = SCALES[config.scale], ROOTS[config.root]
    for step in range(config.steps * config.repeats):
        index, position = step % len(pattern), step % 16
        section = section_at(step, config)["index"]
        harmony = harmony_at(step, config)
        for channel, name in enumerate(tracks):
            value = pattern[index][channel]
            # Revisit a two-bar motif. Fresh measurements can replace selected
            # pitches in the answering bars; rhythmic controls remain fresh.
            motif_index = (step % 32) % len(pattern)
            rank = ((value & 7) * 3 + position * 5 + channel) % 16 / 16
            answer = step % 64 >= 32 and rank < config.variation
            pitch_index = index if answer else motif_index
            pitch_value = pattern[pitch_index][channel]
            choice = pitch_value & 7
            anchor = position in ((0, 6, 10) if channel == 0 else (2, 6, 10, 14))
            extra = bool(value & 8) and rank < config.density
            if not (anchor or extra):
                continue
            if section == 0 and channel == 1 and position not in (6, 14):
                continue
            if section == 2 and position not in ((0,) if channel == 0 else (6, 14)):
                continue
            # Stable bass anchors and chord-tone arpeggios form a recognizable
            # phrase. Measured pitch bits still choose the other tones.
            degrees = (0, 0, 4, 2, 0, 4, 6, 7) if channel == 0 else (0, 2, 4, 6, 7, 9, 4, 2)
            relative = 0 if channel == 0 and position == 0 else degrees[choice]
            degree = harmony + relative
            pitch = _fit_register((36 if channel == 0 else 60) + tonic + _scale_note(scale, degree),
                                  36 if channel == 0 else 60, 50 if channel == 0 else 79)
            if width >= 7 and pitch_value & 64 and (channel == 1 or position >= 14):
                pitch += 12
            if channel == 1:
                pitch = _fit_register(pitch, 60, 86)
            start = step * STEP_TICKS + (round(STEP_TICKS * config.swing) if step % 2 else 0)
            available = min(STEP_TICKS - (start - step * STEP_TICKS), config.total_ticks - start)
            fill = section != 2 and position >= 14 and rank < config.spice and (
                (width >= 8 and value & 128) or (channel == 1 and answer))
            count = 2 if fill else 1
            gate = 0.42 if width >= 5 and value & 16 else 0.74
            velocity = (100 if position % 4 == 0 else 79) - channel * 8
            velocity += 12 if width >= 6 and value & 32 else 0
            velocity += (-8, 0, -18, 6)[section]
            detail = "root anchor" if channel == 0 and position == 0 else f"pitch choice {choice} selects scale degree {degree + 1}"
            reason = f"{detail}; {'measured variation' if answer else 'two-bar motif'}; {'groove anchor' if anchor else 'measured rhythm + density'}"
            for repeat in range(count):
                offset = repeat * available // count
                duration = max(1, int(available / count * gate))
                passing = _scale_note(scale, degree + 1) - _scale_note(scale, degree) if repeat and channel else 0
                tracks[name].append(NoteEvent(start + offset, duration, pitch + passing,
                    max(30, min(120, velocity - repeat * 10)), channel, step, index, pitch_index,
                    reason + ("; end-of-bar fill" if fill else "")))
    return tracks


def _ambient(pattern, width, config):
    tracks = {"Quantum Bass": [], "Quantum Pad": []}
    scale, tonic = SCALES[config.scale], ROOTS[config.root]
    previous = (60 + tonic, 60 + tonic + scale[2], 60 + tonic + scale[4])
    onsets = []
    total_steps = config.steps * config.repeats
    for step in range(total_steps):
        index = step % len(pattern)
        bass, pad = pattern[index]
        section = section_at(step, config)["index"]
        # Two-bar anchors. Optional one-bar answers, never half-note chord churn.
        rank = ((pad & 7) * 3 + step) % 16 / 16
        anchor = step % 4 == 0
        answer = step % 4 == 2 and bool(pad & 8) and rank < config.density * (0.5 if section == 2 else 1)
        if not (anchor or answer):
            continue
        harmony = harmony_at(step, config)
        choice = pad & 7
        # Measured pitch chooses the chord's color and inversion; the slow
        # progression supplies its root. Sus2 / triad / seventh / add9.
        intervals = (0, 1, 4) if choice in (1, 5) else (0, 2, 4)
        if rank < config.spice:
            intervals += (8 if choice % 2 == 0 else 6,)
        chord = tuple(60 + tonic + _scale_note(scale, harmony + i) for i in intervals)
        target = previous if section != 3 else tuple(n + (12 if width >= 7 and pad & 64 else 0) for n in previous)
        previous = _close_voicing(chord, target, 48, 84)
        pitches = previous
        if width >= 8 and pad & 128 and pitches[-1] + 12 <= 88:
            pitches = pitches[:-1] + (pitches[-1] + 12,)
        bass_degree = harmony + (4 if not anchor and bass & 7 in (2, 6) else 0)
        bass_pitch = _fit_register(36 + tonic + _scale_note(scale, bass_degree), 36, 50)
        if width >= 7 and bass & 64 and section == 3:
            bass_pitch += 12
        start = step * config.step_ticks
        if step % 2:
            start += round(config.step_ticks * config.swing)
        onsets.append((step, index, start, bass, pad, bass_pitch, pitches, section, harmony, choice, intervals))
    for pos, (step, index, start, bass, pad, bass_pitch, pitches, section, harmony, choice, intervals) in enumerate(onsets):
        end = onsets[pos + 1][2] if pos + 1 < len(onsets) else config.total_ticks
        dynamic = (-7, 0, -13, 3)[section]
        for channel, (name, notes, value) in enumerate((
                ("Quantum Bass", (bass_pitch,), bass), ("Quantum Pad", pitches, pad))):
            gate = 0.83 if width >= 5 and value & 16 else 0.98
            velocity = (59 if channel == 0 else 50) + dynamic + (7 if width >= 6 and value & 32 else 0)
            # Spread upper voices gently in time; all release before next chord.
            spread = min(90, (end - start) // (len(notes) * 4)) if channel else 0
            for voice, pitch in enumerate(notes):
                offset = voice * spread
                duration = max(1, int((end - start - offset) * gate))
                color = "suspended chord" if intervals[1] == 1 else "three-note chord"
                if len(intervals) == 4:
                    color += " with an added ninth" if intervals[-1] == 8 else " with an added seventh"
                reason = (f"slow harmony degree {harmony + 1}; bass {'root' if step % 4 == 0 else 'root or fifth'}"
                          if channel == 0 else f"choice {choice} selects a {color} on harmony degree {harmony + 1}; move chord notes as little as possible; gently stagger their starts")
                tracks[name].append(NoteEvent(start + offset, duration, pitch, velocity, channel,
                                              step, index, index, reason))
    return tracks
