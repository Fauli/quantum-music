"""Verify the exact circuits and the saved ideal predictions without IBM access."""
from pathlib import Path
import json
import sys
import unittest

import numpy as np
from qiskit import QuantumCircuit
from qiskit.quantum_info import Statevector

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from trilogy_run import MIDDLE, N, chain, circuits, layer, simulate


def recordings(suite):
    return json.loads((ROOT / 'hardware' / (suite + '.json')).read_text())['experiments']


class TrilogyTests(unittest.TestCase):
    def test_eraser_conditional_interference(self):
        saved = recordings('eraser')
        logical = dict(circuits('eraser'))
        self.assertEqual(list(logical), list(saved))
        for key, circuit in logical.items():
            kind, n = key.split('-')
            cos = np.cos((int(n) - 24) * np.pi / 8) if kind == 'erase' else 0
            expected = np.array([1 + cos, 1 - cos, 1 - cos, 1 + cos]) / 4
            actual = Statevector.from_instruction(circuit).probabilities()
            np.testing.assert_allclose(actual, expected, atol=1e-12)
            np.testing.assert_allclose(actual, saved[key]['ideal'], atol=1e-10)

    def test_fixed_boundary_ising_layer_equivalence(self):
        # Independent construction from ZZ rotations including the exterior spins.
        ref = QuantumCircuit(N)
        ref.rx(np.pi / 6, range(N))
        for q in range(N - 1):
            ref.rzz(np.pi / 2, q, q + 1)
        ref.rz(np.pi / 2, [0, N - 1])
        self.assertTrue(Statevector.from_instruction(layer()).equiv(Statevector.from_instruction(ref)))

    def test_ideal_chain_and_all_mirrors(self):
        saved = recordings('chain')
        logical = dict(circuits('chain'))
        self.assertEqual(list(logical), list(saved))
        self.assertEqual(chain(MIDDLE, 6, 6).count_ops()['cz'], 12 * (N - 1))
        self.assertEqual(chain(MIDDLE, 6, 6).count_ops()['barrier'], 2)
        for key, p in zip(logical, simulate(list(logical.values())), strict=True):
            pred = saved[key]['ideal']
            self.assertAlmostEqual(pred['home'], p[1 << MIDDLE], places=8)
            for i in range(N):
                ones = p.reshape(-1, 2, 1 << i)[:, 1, :].sum()
                self.assertAlmostEqual(pred['ones'][i], ones, places=8)
        for k in range(1, 13):
            self.assertEqual(saved[f'clean-{k}-{k}']['ideal']['home'], 1)
            # <psi|Z_middle|psi> = 1 - 2 P_middle(1). Square the overlap.
            mid = saved[f'centre-{k}']['ideal']['ones'][MIDDLE]
            self.assertAlmostEqual(saved[f'flip-{k}-{k}']['ideal']['home'], (1 - 2 * mid)**2, places=8)


if __name__ == '__main__':
    unittest.main()
