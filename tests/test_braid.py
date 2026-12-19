"""The saved braid experiment can be checked without contacting IBM."""
import json
from pathlib import Path
import sys
import unittest

from qiskit.quantum_info import Statevector

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "sculptures"))
from braid_run import braid, CODES, SHOTS
sys.path.pop(0)


class BraidTests(unittest.TestCase):
    def test_all_prefixes_and_hardware_record(self):
        data = json.loads((ROOT / "sculptures/hardware/braid.json").read_text())
        self.assertEqual(data["codes"], CODES)
        self.assertEqual(data["shots"], SHOTS)
        errors = 0
        for code in CODES:
            qc = braid(code)
            self.assertEqual(qc.num_qubits, 1)
            self.assertEqual([op.operation.name for op in qc.data],
                             ["rx", "barrier", "rz", "barrier", "rz", "barrier", "rx"])
            answer = code.count("1") % 2
            self.assertAlmostEqual(Statevector(qc).probabilities()[1], answer)
            qc.data.pop()
            a, b = Statevector(qc).data
            self.assertAlmostEqual(abs(a)**2, 0.5)
            self.assertAlmostEqual(b/a, 1j * (-1)**code[:3].count("1"))
            errors += data["recordings"][code]["bits"].count(str(1-answer))
        self.assertEqual(errors, 151)
