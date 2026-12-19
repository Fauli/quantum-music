"""Exercise the installed IBM Sampler against a local backend, never a QPU."""

import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from qiskit.providers.fake_provider import GenericBackendV2

from main import main
from quantum_engine import QuantumConfig, connect_ibm, measurement_statistics, sample_ibm

HAS_RUNTIME = importlib.util.find_spec("qiskit_ibm_runtime") is not None
HAS_AER = importlib.util.find_spec("qiskit_aer") is not None


@unittest.skipUnless(HAS_RUNTIME and HAS_AER, "optional IBM/Aer dependencies are not installed")
class IBMAdapterTests(unittest.TestCase):
    def setUp(self):
        # This patch prevents loading any saved account or making a service request.
        self.mock_service = patch("qiskit_ibm_runtime.QiskitRuntimeService")
        service = self.mock_service.start()
        self.addCleanup(self.mock_service.stop)
        self.service = service
        service.return_value.backend.return_value = GenericBackendV2(8, seed=123, noise_info=False)

    def test_real_sampler_transpilation_and_joint_bitstrings_locally(self):
        for phase in (0, 1):
            batch = sample_ibm(QuantumConfig(interference=phase, entanglement=1),
                               64, "local-test", seed=123, progress=lambda _: None)
            self.assertEqual(len(batch.bitstrings), 64)
            self.assertTrue(batch.job_id)
            stats = measurement_statistics(batch, 4)
            self.assertEqual(stats["register_agreement"], 1 - phase)
            self.assertEqual(stats["rhythm_bit_agreement"], 1 - phase)

    def test_compare_command_exports_both_results(self):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / "comparison.mid"
            code = main(["--backend", "compare", "--ibm-backend", "local-test",
                         "--output", str(output), "--shots", "64", "--seed", "123"])
            self.assertEqual(code, 0)
            self.assertTrue(output.with_stem("comparison_simulator").exists())
            self.assertTrue(output.with_stem("comparison_ibm").exists())
            ibm_report = json.loads(output.with_stem("comparison_ibm").with_suffix(".json").read_text())
            self.assertIn("qiskit-ibm-runtime", ibm_report["versions"])
            report = json.loads(output.with_suffix(".comparison.json").read_text())
            self.assertTrue(0 <= report["empirical_total_variation_distance"] <= 1)

    def test_simulator_does_not_open_ibm_account(self):
        with tempfile.TemporaryDirectory() as directory:
            self.assertEqual(main(["--output", str(Path(directory) / "local.mid"), "--seed", "123"]), 0)
            self.service.assert_not_called()

    def test_project_account_file_is_used_without_reading_its_contents(self):
        with tempfile.TemporaryDirectory() as directory:
            credentials = Path(directory) / "qiskit-ibm.json"
            credentials.write_text("{}")
            with patch("quantum_engine.LOCAL_IBM_CREDENTIALS", credentials):
                connect_ibm("quantum-music-open")
            self.service.assert_called_once_with(
                filename=str(credentials), name="quantum-music-open")

    def test_missing_project_credentials_preserve_standard_account_lookup(self):
        with tempfile.TemporaryDirectory() as directory:
            with patch("quantum_engine.LOCAL_IBM_CREDENTIALS", Path(directory) / "missing.json"):
                connect_ibm()
                connect_ibm("existing-account")
            self.assertEqual(self.service.call_args_list[0].kwargs, {})
            self.assertEqual(self.service.call_args_list[1].kwargs, {"name": "existing-account"})


if __name__ == "__main__":
    unittest.main()
