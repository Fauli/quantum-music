"""Local circuit checks only. Never connect to IBM or submit a job."""
import importlib.util
from pathlib import Path
import unittest
import numpy as np
from qiskit.quantum_info import Statevector

spec=importlib.util.spec_from_file_location('wave_hardware',Path(__file__).resolve().parents[1]/'hardware_run.py')
hardware=importlib.util.module_from_spec(spec)
spec.loader.exec_module(hardware)


class CompactWalkTests(unittest.TestCase):
    def test_ghost_codes_are_exactly_the_ideal_zeros(self):
        circuit, _ = hardware.build_compact_walk(hardware.RECIPE)
        raw = Statevector.from_instruction(circuit).probabilities()
        self.assertEqual(np.flatnonzero(raw < 1e-14).tolist(), [0, 2, 4, 6, 25, 27, 29, 31])

    def test_compact_circuits_match_the_original_browser_model(self):
        for size in (4,8,16):
            for sources in (1,2):
                for steps in (0,1,2,3,4):
                    with self.subTest(size=size,sources=sources,steps=steps):
                        config=dict(hardware.RECIPE,size=size,sources=sources,steps=steps)
                        circuit,encoding=hardware.build_compact_walk(config)
                        ideal=hardware.position_distribution(Statevector.from_instruction(circuit).probabilities(),size,encoding)
                        self.assertLess(hardware.check_against_browser(config,ideal),1e-12)

    def test_bit_order_and_coin_marginalization(self):
        # 01100 and 01101 differ only in coin; both decode to (5,3).
        raw=np.zeros(32);raw[12]=0.8;raw[13]=0.2
        mapped=hardware.position_distribution(raw,8,{'x':1,'y':1,'compressed_bits_per_axis':2})
        self.assertAlmostEqual(mapped[3*8+5],1)
        self.assertAlmostEqual(mapped.sum(),1)


if __name__=='__main__':
    unittest.main()
