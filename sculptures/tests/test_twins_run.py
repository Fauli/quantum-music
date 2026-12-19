"""Offline checks of the logical circuits used for the twin recording."""
import json
from pathlib import Path
import sys
import unittest

import numpy as np
from qiskit.quantum_info import Statevector

BASE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BASE))
from twins_run import SETTINGS, check_pair, ideal_results, pair
from hardware_run import RECIPE, build_compact_walk

RECORD = json.loads((BASE / 'hardware' / 'twins.json').read_text())


class TwinWalkTests(unittest.TestCase):
    def test_only_joint_statistics_change_in_the_ideal_walk(self):
        walk, _ = build_compact_walk(RECIPE)
        one = Statevector.from_instruction(walk).probabilities()
        linked, separate = [
            Statevector.from_instruction(pair(flag)).probabilities().reshape(32, 32)
            for flag in (True, False)
        ]
        np.testing.assert_allclose(separate, np.outer(one, one), atol=1e-12)
        for axis in (0, 1):
            np.testing.assert_allclose(linked.sum(axis=axis), one, atol=1e-12)
        self.assertGreater(np.abs(linked - separate).sum(), 0.1)
        for name, results in ideal_results().items():
            for key, value in results.items():
                self.assertAlmostEqual(RECORD['ideal'][name][key], value)

    def test_check_settings_use_the_initial_coin_pair_and_expected_win_rule(self):
        main, control, *checks = RECORD['circuits']
        self.assertEqual(main['initial'], control['initial'])
        coins = [main['initial'][i] for i in (0, 5)]
        self.assertEqual(RECORD['axes_degrees'], list(map(list, SETTINGS)))
        for i, (spec, angles) in enumerate(zip(checks, SETTINGS, strict=True)):
            self.assertEqual(spec['initial'], coins)
            self.assertEqual(spec['shots'], 8192)
            p = Statevector.from_instruction(check_pair(*angles)).probabilities()
            wins = p[1] + p[2] if i == 3 else p[0] + p[3]
            self.assertAlmostEqual(wins, 0.5 + np.sqrt(2) / 4)
            self.assertAlmostEqual(p[0] + p[1], 0.5)
            self.assertAlmostEqual(p[0] + p[2], 0.5)
