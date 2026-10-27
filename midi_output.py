"""Type 1 MIDI: shared tempo, bass on channel 1, lead or pad on channel 2."""

from pathlib import Path

import mido

from sequencer import NoteEvent, SequenceConfig, TICKS_PER_BEAT


def write_midi(path: Path, tracks: dict[str, list[NoteEvent]], config: SequenceConfig) -> Path:
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    midi = mido.MidiFile(type=1, ticks_per_beat=TICKS_PER_BEAT)
    conductor = mido.MidiTrack()
    conductor.append(mido.MetaMessage("track_name", name="Quantum Interference Music"))
    conductor.append(mido.MetaMessage("set_tempo", tempo=mido.bpm2tempo(config.bpm)))
    conductor.append(mido.MetaMessage("time_signature", numerator=4, denominator=4))
    conductor.append(mido.MetaMessage("end_of_track", time=config.total_ticks))
    midi.tracks.append(conductor)
    for name, notes in tracks.items():
        track = mido.MidiTrack()
        track.append(mido.MetaMessage("track_name", name=name))
        events = []
        for note in notes:
            events.append((note.start, 1, mido.Message("note_on", channel=note.channel,
                                                    note=note.note, velocity=note.velocity)))
            events.append((note.start + note.duration, 0, mido.Message("note_off",
                          channel=note.channel, note=note.note, velocity=0)))
        last_tick = 0
        # Note-offs precede note-ons at identical times.
        for tick, _, message in sorted(events, key=lambda item: (item[0], item[1])):
            track.append(message.copy(time=tick - last_tick))
            last_tick = tick
        track.append(mido.MetaMessage("end_of_track", time=max(0, config.total_ticks - last_tick)))
        midi.tracks.append(track)
    midi.save(str(path))
    return path
