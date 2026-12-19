import csv
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
import wave

import mido
import numpy as np

from midi_output import write_midi
from preview import write_preview
from quantum_engine import (MeasurementBatch, QuantumConfig, build_circuit, ideal_diagnostics,
                            ideal_state, measurement_statistics, sample_simulator, split_outcome)
from sequencer import SequenceConfig, _close_voicing, sequence


class QuantumPhysicsTests(unittest.TestCase):
    def test_interference_extremes_and_uniform_midpoint(self):
        for phase, expected in ((0, 0), (1, 255)):
            probs = ideal_state(QuantumConfig(interference=phase, entanglement=0)).probabilities()
            self.assertAlmostEqual(probs[expected], 1)
        probs = ideal_state(QuantumConfig(interference=0.5, entanglement=0)).probabilities()
        np.testing.assert_allclose(probs, np.full(256, 1 / 256), atol=1e-12)

    def test_partial_superposition_matches_analytic_interferometer(self):
        config = QuantumConfig(superposition=0.6, interference=0.7, entanglement=0)
        probs = ideal_state(config).probabilities([0])
        expected = np.sin(np.pi * 0.6 / 2)**2 * np.sin(np.pi * 0.7 / 2)**2
        self.assertAlmostEqual(probs[1], expected)

    def test_zero_preparation_stays_zero(self):
        state = ideal_state(QuantumConfig(superposition=0, interference=0.7, entanglement=1))
        self.assertAlmostEqual(state.probabilities()[0], 1)

    def test_entangled_phase_changes_joint_distribution_not_marginals(self):
        for phase in (0, 1):
            config = QuantumConfig(interference=phase, entanglement=1)
            state = ideal_state(config)
            for index, probability in enumerate(state.probabilities()):
                bass, lead = split_outcome(f"{index:08b}", 4)
                allowed = bass == lead if phase == 0 else bass ^ lead == 15
                self.assertAlmostEqual(probability, 1 / 16 if allowed else 0)
            np.testing.assert_allclose(state.probabilities([0, 1, 2, 3]), np.full(16, 1 / 16))
            self.assertAlmostEqual(ideal_diagnostics(config)["ideal_entanglement_entropy_bits"], 4)
        independent = QuantumConfig(entanglement=0)
        self.assertAlmostEqual(ideal_diagnostics(independent)["ideal_entanglement_entropy_bits"], 0)

    def test_coherence_until_final_measurement(self):
        unmeasured = build_circuit(QuantumConfig())
        self.assertNotIn("measure", unmeasured.count_ops())
        circuit = build_circuit(QuantumConfig(), measure=True)
        names = [item.operation.name for item in circuit.data]
        self.assertEqual(names[-8:], ["measure"] * 8)
        self.assertNotIn("measure", names[:-8])

    def test_seed_and_all_supported_sizes(self):
        for size in (8, 10, 12, 14, 16):
            config = QuantumConfig(qubits=size)
            first = sample_simulator(config, 8, 123).bitstrings
            self.assertEqual(first, sample_simulator(config, 8, 123).bitstrings)
            self.assertTrue(all(len(bits) == size for bits in first))

    def test_bit_order(self):
        self.assertEqual(split_outcome("00111001", 4), (9, 3))

    def test_measurement_statistics_separates_per_bit_and_exact_pitch_agreement(self):
        # bass=0001 (1), lead=0011 (3): 2 of 3 pitch bits agree, exact 3-bit pitch differs,
        # rhythm bit (bit 3) agrees (0 == 0), total 3 of 4 bits agree.
        stats = measurement_statistics(MeasurementBatch(["00110001"], "test"), 4)
        self.assertAlmostEqual(stats["pitch_bit_agreement"], 2 / 3)
        self.assertAlmostEqual(stats["pitch_value_agreement"], 0.0)
        self.assertAlmostEqual(stats["rhythm_bit_agreement"], 1.0)
        self.assertAlmostEqual(stats["mean_bit_agreement"], 3 / 4)
        self.assertAlmostEqual(stats["register_agreement"], 0.0)


class MusicalOutputTests(unittest.TestCase):
    def test_measurements_drive_rhythm_pitch_and_repeats(self):
        config = SequenceConfig(steps=2, repeats=2)
        tracks = sequence(["00000000", "00001001"], 4, config)
        bass, lead = tracks.values()
        self.assertEqual([note.start for note in bass], [0, 120, 360])
        self.assertEqual([note.start for note in lead], [0])
        self.assertEqual(bass[0].note, 36)
        self.assertEqual(lead[0].note, 60)

    def test_roundtrip_timing_channels_and_balanced_notes(self):
        for mode in ("techno", "ambient"):
            with self.subTest(mode=mode):
                self._check_midi_roundtrip(mode)

    def _check_midi_roundtrip(self, mode):
        config = SequenceConfig(steps=5, repeats=3, bpm=125, root="B", swing=0.45, mode=mode)
        tracks = sequence(["1" * 16] * 5, 8, config)
        with tempfile.TemporaryDirectory() as directory:
            path = write_midi(Path(directory) / "test.mid", tracks, config)
            midi = mido.MidiFile(path)
            self.assertEqual(midi.type, 1)
            self.assertEqual(len(midi.tracks), 3)
            self.assertAlmostEqual(midi.length, 15 * (2 if mode == "ambient" else 0.25) * 60 / 125)
            for channel, track in enumerate(midi.tracks[1:]):
                active = set()
                tick = 0
                for msg in track:
                    self.assertGreaterEqual(msg.time, 0)
                    tick += msg.time
                    if msg.type == "note_on":
                        self.assertEqual(msg.channel, channel)
                        self.assertNotIn(msg.note, active)
                        self.assertLessEqual(msg.note, 127)
                        active.add(msg.note)
                    elif msg.type == "note_off":
                        self.assertIn(msg.note, active)
                        active.remove(msg.note)
                self.assertEqual(active, set())
                self.assertEqual(tick, config.total_ticks)
            self.assertFalse(any(msg.type == "program_change" for track in midi.tracks for msg in track))

    def test_preview_has_audio_and_expected_length(self):
        for mode in ("techno", "ambient"):
            with self.subTest(mode=mode):
                self._check_preview(mode)

    def _check_preview(self, mode):
        config = SequenceConfig(steps=8, repeats=1, mode=mode)
        tracks = sequence(["1" * 8] * 8, 4, config)
        with tempfile.TemporaryDirectory() as directory:
            path = write_preview(Path(directory) / "preview.wav", tracks, config)
            with wave.open(str(path)) as audio:
                self.assertEqual(audio.getnchannels(), 2)
                expected_duration = config.duration_seconds + (1.2 if mode == "ambient" else 0.4)
                self.assertAlmostEqual(audio.getnframes() / audio.getframerate(), expected_duration, places=4)
                samples = np.frombuffer(audio.readframes(audio.getnframes()), dtype="<i2")
                self.assertGreater(np.max(np.abs(samples)), 1000)
                self.assertLessEqual(np.max(np.abs(samples)), 31130)

    def test_ambient_holds_notes_and_uses_scale_chords(self):
        config = SequenceConfig(steps=4, repeats=1, mode="ambient", spice=0)
        tracks = sequence(["00000000"] * 4, 4, config)
        bass, pad = tracks.values()
        self.assertEqual(len(bass), 1)
        self.assertEqual([note.note for note in pad], [60, 63, 67])
        self.assertTrue(all(note.duration > 7 * 480 for note in bass + pad))
        self.assertTrue(all(note.velocity < 80 for note in bass + pad))
        # The same pitch choices with trigger bits set create new onsets.
        triggered = sequence(["10001000"] * 4, 4, config)
        self.assertEqual(len(triggered["Quantum Bass"]), 4)
        self.assertEqual(len(triggered["Quantum Pad"]), 12)

    def test_ambient_voice_leading_avoids_large_chord_jumps(self):
        config = SequenceConfig(steps=8, repeats=2, mode="ambient", spice=0)
        tracks = sequence([f"{8 + degree:04b}" * 2 for degree in range(8)], 4, config)
        pad = tracks["Quantum Pad"]
        chords = [tuple(note.note for note in pad[index:index + 3]) for index in range(0, len(pad), 3)]
        for chord in chords:
            self.assertEqual(len(set(chord)), 3)
            self.assertTrue(all(note % 12 in (0, 2, 3, 5, 7, 8, 10) for note in chord))
        for previous, current in zip(chords, chords[1:]):
            self.assertTrue(all(abs(a - b) <= 5 for a, b in zip(previous, current)))

    def test_mode_cli_defaults_and_same_quantum_measurements(self):
        script = Path(__file__).resolve().parents[1] / "main.py"
        reports = {}
        with tempfile.TemporaryDirectory() as directory:
            for mode, bpm, beats in (("techno", 128, 0.25), ("ambient", 72, 2)):
                result = subprocess.run([sys.executable, str(script), "--mode", mode,
                                         "--steps", "4", "--repeats", "1", "--seed", "123"],
                                        cwd=directory, capture_output=True, text=True)
                self.assertEqual(result.returncode, 0, result.stderr)
                path = Path(directory) / "output" / f"quantum-{mode}.mid"
                self.assertTrue(path.exists())
                report = json.loads(path.with_suffix(".json").read_text())
                self.assertEqual(report["sequence"]["mode"], mode)
                self.assertEqual(report["sequence"]["bpm"], bpm)
                self.assertEqual(report["step_beats"], beats)
                reports[mode] = report
            self.assertEqual(reports["ambient"]["quantum"], reports["techno"]["quantum"])
            self.assertEqual(reports["ambient"]["sampled_bitstrings"], reports["techno"]["sampled_bitstrings"])
            result = subprocess.run([sys.executable, str(script), "--mode", "ambient", "--bpm", "90",
                                     "--preset", "locked", "--root", "D", "--seed", "123"],
                                    cwd=directory, capture_output=True, text=True)
            self.assertEqual(result.returncode, 0, result.stderr)
            report = json.loads((Path(directory) / "output/quantum-ambient.json").read_text())
            self.assertEqual(report["sequence"]["bpm"], 90)
            self.assertEqual(report["sequence"]["root"], "D")
            self.assertEqual(report["statistics"]["register_agreement"], 1)

    def test_cli_exports_and_rejects_invalid_inputs(self):
        script = Path(__file__).resolve().parents[1] / "main.py"
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "demo.mid"
            result = subprocess.run([sys.executable, str(script), "--output", str(path),
                                     "--steps", "8", "--seed", "123", "--preview"], capture_output=True, text=True)
            self.assertEqual(result.returncode, 0, result.stderr)
            report = json.loads(path.with_suffix(".json").read_text())
            self.assertEqual(report["statistics"]["shots"], 1024)
            self.assertEqual(len(report["pattern_bitstrings"]), 8)
            self.assertTrue(path.with_suffix(".wav").exists())
            with path.with_suffix(".notes.csv").open() as trace:
                rows = list(csv.DictReader(trace))
            midi_note_count = sum(message.type == "note_on" for track in mido.MidiFile(path).tracks for message in track)
            self.assertEqual(len(rows), midi_note_count)
            for row in rows:
                index = int(row["measurement_index"])
                self.assertEqual(row["measurement_bits"], report["sampled_bitstrings"][index])
                self.assertEqual(index, int(row["step_zero_based"]) % 8)
            for flags in (["--shots", "2"], ["--bpm", "nan"], ["--interference", "2"],
                          ["--backend", "ibm"], ["--seed", "-1"], ["--mode", "unknown"],
                          ["--spice", "nan"], ["--spice", "1.1"], ["--progression", "unknown"],
                          ["--evolve", "--shots", "8", "--steps", "8", "--repeats", "2"],
                          ["--mode", "ambient", "--steps", "256", "--repeats", "1", "--preview"]):
                result = subprocess.run([sys.executable, str(script), *flags], capture_output=True)
                self.assertEqual(result.returncode, 2)


class ArrangementTests(unittest.TestCase):
    def test_documented_bitstring_to_midi_example(self):
        config = SequenceConfig(steps=2, repeats=1, bpm=120, spice=0)
        tracks = sequence(["00000000", "10111001"], 4, config)
        bass = tracks["Quantum Bass"][1]
        lead = tracks["Quantum Lead"][1]
        self.assertEqual((bass.start, bass.duration, bass.note, bass.velocity, bass.channel), (120, 96, 36, 82, 0))
        self.assertEqual((lead.start, lead.duration, lead.note, lead.velocity, lead.channel), (120, 96, 65, 74, 1))

    def test_documented_four_step_techno_and_ambient_walkthrough(self):
        shots = ["00000000", "10111001", "01001010", "11000011"]
        techno = sequence(shots, 4, SequenceConfig(steps=4, repeats=1, bpm=120, spice=0))
        self.assertEqual([(n.step, n.note) for n in techno["Quantum Bass"]], [(0, 36), (1, 36), (2, 43)])
        self.assertEqual([(n.step, n.note) for n in techno["Quantum Lead"]], [(0, 60), (1, 65), (3, 67)])
        ambient = sequence(shots, 4, SequenceConfig(steps=4, repeats=1, bpm=120, spice=0, mode="ambient"))
        self.assertEqual([(n.step, n.note) for n in ambient["Quantum Bass"]], [(0, 48), (1, 50), (2, 51)])
        pad_by_step = {}
        for note in ambient["Quantum Pad"]:
            pad_by_step.setdefault(note.step, []).append(note.note)
        self.assertEqual(pad_by_step, {0: [60, 63, 67], 1: [60, 65, 68], 3: [58, 62, 67]})

    def test_spice_adds_passing_notes_and_extended_chords(self):
        bits = ["10011001"] * 4
        plain = sequence(bits, 4, SequenceConfig(steps=4, repeats=1, spice=0))
        spicy = sequence(bits, 4, SequenceConfig(steps=4, repeats=1, spice=1))
        self.assertEqual(len(spicy["Quantum Lead"]), len(plain["Quantum Lead"]) + 1)
        self.assertNotEqual(spicy["Quantum Lead"][-1].note, spicy["Quantum Lead"][-2].note)
        for word in ("10001000", "10011001"):
            pad = sequence([word], 4, SequenceConfig(steps=1, repeats=1, mode="ambient", spice=1))["Quantum Pad"]
            self.assertEqual(len(pad), 4)
            self.assertEqual(len({note.note % 12 for note in pad}), 4)

    def test_progression_changes_harmony_with_identical_measurements(self):
        tracks = sequence(["0" * 8] * 64, 4,
                          SequenceConfig(steps=64, repeats=1, spice=0, progression="cycle"))
        downbeats = {note.start: note.note for note in tracks["Quantum Bass"]}
        self.assertEqual([downbeats[step * 120] for step in (0, 16, 32, 48)], [36, 44, 39, 46])
        pad = sequence(["0" * 8] * 16, 4,
                       SequenceConfig(steps=16, repeats=1, mode="ambient", spice=0, progression="cycle"))["Quantum Pad"]
        harmonies = [{note.note % 12 for note in pad if note.start == step * 960} for step in (0, 4, 8, 12)]
        self.assertEqual(harmonies, [{0, 3, 7}, {8, 0, 3}, {3, 7, 10}, {10, 2, 5}])

    def test_evolution_uses_fresh_measurements_not_repeated_first_pattern(self):
        bits = ["10001000", "10011001"]
        looped = sequence(bits, 4, SequenceConfig(steps=1, repeats=2, spice=0))
        evolving = sequence(bits, 4, SequenceConfig(steps=1, repeats=2, spice=0, evolve=True))
        self.assertEqual([note.note for note in looped["Quantum Lead"]], [60, 60])
        self.assertEqual([note.note for note in evolving["Quantum Lead"]], [60, 62])
        with self.assertRaises(ValueError):
            sequence(bits[:1], 4, SequenceConfig(steps=1, repeats=2, evolve=True))

    def test_extra_qubits_control_distinct_musical_attributes(self):
        config = SequenceConfig(steps=1, repeats=1, spice=0)
        for width, bit in ((5, 4), (6, 5), (7, 6), (8, 7)):
            with self.subTest(qubits=2 * width):
                baseline = sequence(["0" * (2 * width)], width, config)["Quantum Lead"]
                register = f"{1 << bit:0{width}b}"
                changed = sequence([register * 2], width, config)["Quantum Lead"]
                if bit == 4:
                    self.assertLess(changed[0].duration, baseline[0].duration)
                elif bit == 5:
                    self.assertGreater(changed[0].velocity, baseline[0].velocity)
                elif bit == 6:
                    self.assertEqual(changed[0].note, baseline[0].note + 12)
                else:
                    self.assertEqual(len(changed), 2)

    def test_spiced_arrangements_are_valid_for_every_qubit_count_and_scale(self):
        for size in (8, 10, 12, 14, 16):
            bits = sample_simulator(QuantumConfig(qubits=size), 64, 123).bitstrings
            for mode in ("techno", "ambient"):
                for scale in ("minor", "dorian", "phrygian"):
                    with self.subTest(size=size, mode=mode, scale=scale):
                        config = SequenceConfig(steps=16, repeats=4, mode=mode, root="B", scale=scale,
                                                swing=0.45, spice=1, progression="cycle", evolve=True)
                        tracks = sequence(bits, size // 2, config)
                        self.assertEqual(tracks, sequence(bits, size // 2, config))
                        for channel, notes in enumerate(tracks.values()):
                            active = set()
                            events = []
                            for note in notes:
                                self.assertTrue(0 <= note.note <= 127)
                                if mode == "techno":
                                    self.assertLessEqual(note.note, 62 if channel == 0 else 88)
                                else:
                                    self.assertLessEqual(note.note, 63 if channel == 0 else 88)
                                self.assertTrue(1 <= note.velocity <= 127)
                                self.assertGreater(note.duration, 0)
                                self.assertLessEqual(note.start + note.duration, config.total_ticks)
                                events.extend(((note.start, 1, note.note), (note.start + note.duration, 0, note.note)))
                            for _, on, pitch in sorted(events):
                                if on:
                                    self.assertNotIn(pitch, active)
                                    active.add(pitch)
                                else:
                                    self.assertIn(pitch, active)
                                    active.remove(pitch)
                                self.assertLessEqual(len(active), 4 if mode == "ambient" and channel == 1 else 1)
                            self.assertEqual(active, set())

    def test_evolving_cli_report_and_trace(self):
        script = Path(__file__).resolve().parents[1] / "main.py"
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "evolving.mid"
            result = subprocess.run([sys.executable, str(script), "--mode", "ambient", "--qubits", "16",
                                     "--steps", "4", "--repeats", "2", "--shots", "8", "--evolve",
                                     "--spice", "0.7", "--progression", "cycle", "--seed", "123",
                                     "--output", str(path)], capture_output=True, text=True)
            self.assertEqual(result.returncode, 0, result.stderr)
            report = json.loads(path.with_suffix(".json").read_text())
            self.assertEqual(len(report["used_bitstrings"]), 8)
            with path.with_suffix(".notes.csv").open() as trace:
                rows = list(csv.DictReader(trace))
            self.assertTrue(any(int(row["measurement_index"]) >= 4 for row in rows))
            self.assertTrue(all(row["measurement_index"] == row["step_zero_based"] for row in rows))

    def test_close_voicing_handles_ninths_voice_count_changes_and_high_chords(self):
        # C minor add9 (C, Eb, G, D9) should keep the 9th above the triad without a D-Eb semitone rub.
        voicing = _close_voicing((60, 63, 67, 74), (60, 63, 67))
        self.assertEqual(voicing, (60, 63, 67, 74))
        self.assertTrue(all(b - a >= 2 for a, b in zip(voicing, voicing[1:])))
        # High starting chords (e.g. root B + high progression degree + 9th) must still normalize cleanly.
        high_voicing = _close_voicing((96, 99, 103, 110), (60, 63, 67))
        self.assertTrue(48 <= high_voicing[0] and high_voicing[-1] <= 84)
        # Transitioning 3 -> 4 voices considers the 4th voice rather than ignoring it.
        low_target = _close_voicing((60, 63, 67, 70), (51, 55, 60))
        self.assertLessEqual(low_target[-1], 67)

    def test_techno_ornament_stays_a_scale_neighbor_when_progression_folds(self):
        # Step 51 is bar 3 (harmony offset 6), step % 4 == 3; degree 13 folds down an octave,
        # and the passing note must still be within 2 semitones of the main lead note.
        config = SequenceConfig(steps=64, repeats=1, root="B", spice=1, progression="cycle")
        tracks = sequence(["11111111"] * 64, 4, config)
        step51 = [note for note in tracks["Quantum Lead"] if note.step == 51]
        self.assertEqual(len(step51), 2)
        self.assertIn(abs(step51[1].note - step51[0].note), (1, 2))


if __name__ == "__main__":
    unittest.main()
