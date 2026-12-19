import hashlib
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import mido

from arrangement import sections
from main import main
from midi_output import write_midi
from quantum_engine import QuantumConfig, sample_simulator
from sequencer import SCALES, SequenceConfig, sequence


class StructuredMusicTests(unittest.TestCase):
    def test_structured_notes_are_deterministic_in_scale_and_have_valid_lifetimes(self):
        for qubits in (8, 10, 12, 14, 16):
            words = sample_simulator(QuantumConfig(qubits=qubits), 256, 17).bitstrings
            for mode in ('techno', 'ambient'):
                for scale in SCALES:
                    config = SequenceConfig(steps=64, repeats=4, mode=mode, root='B', scale=scale,
                        spice=1, swing=.45, evolve=True, progression='cycle', arrangement='structured')
                    tracks = sequence(words, qubits // 2, config)
                    self.assertEqual(tracks, sequence(words, qubits // 2, config))
                    for channel, notes in enumerate(tracks.values()):
                        events = []
                        for n in notes:
                            self.assertIn((n.note - 11) % 12, SCALES[scale])
                            self.assertTrue(0 <= n.note <= 127 and 1 <= n.velocity <= 127)
                            self.assertTrue(n.duration > 0 and n.start + n.duration <= config.total_ticks)
                            self.assertTrue(0 <= n.measurement_index < len(words))
                            self.assertTrue(0 <= n.pitch_measurement_index < len(words))
                            events.extend([(n.start, 1, n.note), (n.start+n.duration, 0, n.note)])
                        active = set()
                        for _, on, pitch in sorted(events):
                            if on:
                                self.assertNotIn(pitch, active)
                                active.add(pitch)
                            else:
                                self.assertIn(pitch, active)
                                active.remove(pitch)
                            self.assertLessEqual(len(active), 4 if mode == 'ambient' and channel == 1 else 1)
                        self.assertFalse(active)

    def test_motif_repeats_and_variation_uses_fresh_pitch_measurements(self):
        words = [f'{i % 256:08b}' * 2 for i in range(64)]
        fixed = sequence(words, 8, SequenceConfig(steps=64, repeats=1, evolve=True,
            variation=0, arrangement='structured'))['Quantum Lead']
        self.assertTrue(all(n.pitch_measurement_index == n.step % 32 for n in fixed))
        varied = sequence(words, 8, SequenceConfig(steps=64, repeats=1, evolve=True,
            variation=1, arrangement='structured'))['Quantum Lead']
        self.assertTrue(any(n.pitch_measurement_index == n.step and n.step >= 32 for n in varied))
        self.assertNotEqual([(n.step,n.note) for n in fixed], [(n.step,n.note) for n in varied])

    def test_density_changes_note_count_and_break_is_quieter(self):
        words = ['1' * 16] * 256
        counts = []
        for density in (0, 1):
            config = SequenceConfig(steps=256, repeats=1, arrangement='structured', density=density, spice=0)
            tracks = sequence(words, 8, config)
            counts.append(sum(map(len, tracks.values())))
            per_section = [sum(s['start'] <= n.start < s['end'] for ns in tracks.values() for n in ns) for s in sections(config)]
            self.assertLess(per_section[2], per_section[1])
            self.assertLess(per_section[2], per_section[3])
        self.assertLess(counts[0], counts[1])

    def test_ambient_has_slow_chords_and_different_harmonic_path(self):
        words = ['1' * 16] * 256
        config = SequenceConfig(steps=32, repeats=1, mode='ambient', arrangement='structured', progression='cycle')
        tracks = sequence(words, 8, config)
        self.assertTrue(all(n.step % 2 == 0 for ns in tracks.values() for n in ns))
        self.assertGreater(min(n.duration for n in tracks['Quantum Bass']), 480)
        roots = [next(n.note % 12 for n in tracks['Quantum Bass'] if n.step == s) for s in (0,8,16,24)]
        self.assertEqual(roots, [0,5,8,3])

    def test_offline_remap_matches_trace_and_never_samples(self):
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory) / 'source.json'
            output = Path(directory) / 'remap.mid'
            source.write_text(json.dumps({'quantum': {'qubits': 8}, 'backend':'recorded-test',
                'job_id':'saved-job', 'sampled_bitstrings':['10111001'] * 64}))
            with patch('main.sample_ibm') as ibm, patch('main.sample_simulator') as simulator:
                self.assertEqual(main(['--measurements',str(source),'--steps','16','--repeats','4',
                    '--evolve','--output',str(output)]),0)
                ibm.assert_not_called(); simulator.assert_not_called()
            report = json.loads(output.with_suffix('.json').read_text())
            self.assertEqual(report['job_id'], 'saved-job')
            self.assertEqual(report['midi_sha256'], hashlib.sha256(output.read_bytes()).hexdigest())
            notes = report['visualization']['notes']
            self.assertEqual(len(notes), sum(m.type=='note_on' for t in mido.MidiFile(output).tracks for m in t))
            for note in notes:
                self.assertEqual(report['sampled_bitstrings'][note['measurement_index']], '10111001')
                self.assertTrue(note['explanation'])
            midi = mido.MidiFile(output)
            self.assertAlmostEqual(midi.length, 64*.25*60/128)

    def test_mode_defaults_and_controls(self):
        from main import parser
        self.assertEqual(parser().parse_args([]).arrangement, 'structured')
        for field in ('density', 'variation'):
            for value in (-.1, 1.1, float('nan')):
                with self.assertRaises(ValueError):
                    SequenceConfig(**{field:value})


if __name__ == '__main__':
    unittest.main()
