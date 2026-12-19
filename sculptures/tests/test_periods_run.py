"""Check the two fixed classroom circuits against their saved predictions offline."""
from pathlib import Path
import json
import sys
import unittest

import numpy as np
from qiskit.quantum_info import Statevector

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from periods_run import lesson, reference


class PeriodTests(unittest.TestCase):
    def test_classroom_predictions(self):
        saved = json.loads((ROOT / 'hardware' / 'periods.json').read_text())['experiments']
        self.assertEqual(set(saved), {'15-mix', '15-direct', '21-mix', '21-direct'})
        for key, item in saved.items():
            with self.subTest(key=key):
                n, mode = key.split('-')
                circuit = lesson(n, mode == 'mix')
                self.assertEqual(circuit.num_qubits, item['qubits'])
                psi = Statevector.from_instruction(circuit)
                self.assertTrue(psi.equiv(Statevector(reference(n, mode == 'mix'))))
                np.testing.assert_allclose(psi.probabilities([0, 1, 2]), item['ideal'], atol=1e-11)
                if mode == 'direct':
                    values = [1, 2, 4, 8] * 2 if n == '15' else [0, 1, 2, 0, 1, 2, 0, 1]
                    expected = [v * 8 + step for step, v in enumerate(values)]
                    np.testing.assert_allclose(psi.probabilities()[expected], 1 / 8)

    def test_only_fixed_examples(self):
        with self.assertRaises(ValueError):
            lesson('35', True)
