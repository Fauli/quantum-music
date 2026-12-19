"""Coherent, paired interferometers; sampling is the final operation."""

from collections import Counter
from dataclasses import asdict, dataclass
import math
from pathlib import Path
from typing import Callable

import numpy as np
from qiskit import QuantumCircuit, QuantumRegister
from qiskit.quantum_info import Statevector

LOCAL_IBM_CREDENTIALS = Path(__file__).resolve().parent / ".secrets" / "qiskit-ibm.json"


def connect_ibm(account: str | None = None):
    """Prefer this project's ignored credentials, then Qiskit's usual account store."""
    try:
        from qiskit_ibm_runtime import QiskitRuntimeService
    except ImportError as exc:
        raise RuntimeError("Install requirements-ibm.txt to use IBM hardware.") from exc
    options = {"name": account} if account else {}
    if LOCAL_IBM_CREDENTIALS.is_file():
        options["filename"] = str(LOCAL_IBM_CREDENTIALS)
    return QiskitRuntimeService(**options)


@dataclass(frozen=True)
class QuantumConfig:
    qubits: int = 8
    superposition: float = 1.0
    interference: float = 0.25
    entanglement: float = 0.85

    def __post_init__(self):
        if self.qubits not in (8, 10, 12, 14, 16):
            raise ValueError("qubits must be one of 8, 10, 12, 14, 16")
        for name in ("superposition", "interference", "entanglement"):
            value = getattr(self, name)
            if not math.isfinite(value) or not 0 <= value <= 1:
                raise ValueError(f"{name} must be between 0 and 1")

    @property
    def width(self) -> int:
        return self.qubits // 2


@dataclass
class MeasurementBatch:
    bitstrings: list[str]
    backend: str
    job_id: str | None = None

    @property
    def counts(self) -> dict[str, int]:
        return dict(sorted(Counter(self.bitstrings).items()))


def build_circuit(config: QuantumConfig, *, measure: bool = False) -> QuantumCircuit:
    bass = QuantumRegister(config.width, "bass")
    lead = QuantumRegister(config.width, "lead")
    circuit = QuantumCircuit(bass, lead, name="quantum_music")
    theta = math.pi * config.superposition / 2
    phase = math.pi * config.interference
    coupling = config.entanglement
    for b, l in zip(bass, lead):
        circuit.ry(theta, b)
        circuit.ry(theta * (1 - coupling), l)
        if coupling:
            circuit.cry(math.pi * coupling, b, l)
        circuit.rz(phase, b)
        circuit.rz(phase * (1 - coupling), l)
        # Recombine probability amplitudes before the one final measurement.
        circuit.ry(-theta, b)
        circuit.ry(-theta, l)
    circuit.metadata = {"quantum_music": asdict(config)}
    if measure:
        circuit.measure_all()
    return circuit


def ideal_state(config: QuantumConfig) -> Statevector:
    return Statevector.from_instruction(build_circuit(config))


def validate_shots(shots: int) -> None:
    if not 1 <= shots <= 65536:
        raise ValueError("shots must be between 1 and 65536")


def sample_simulator(config: QuantumConfig, shots: int, seed: int | None) -> MeasurementBatch:
    validate_shots(shots)
    state = ideal_state(config)
    state.seed(seed)
    return MeasurementBatch([str(bits) for bits in state.sample_memory(shots)], "ideal simulator")


def sample_ibm(
    config: QuantumConfig,
    shots: int,
    backend_name: str,
    account: str | None = None,
    seed: int | None = None,
    progress: Callable[[str], None] = print,
) -> MeasurementBatch:
    """Only called after an explicit --backend ibm/compare request."""
    validate_shots(shots)
    try:
        from qiskit_ibm_runtime.executor_sampler import Sampler
    except ImportError as exc:
        raise RuntimeError("Install requirements-ibm.txt to use IBM hardware.") from exc
    from qiskit.transpiler import generate_preset_pass_manager

    service = connect_ibm(account)
    backend = service.backend(backend_name)
    if backend.num_qubits < config.qubits:
        raise ValueError("The selected backend has too few qubits.")
    manager = generate_preset_pass_manager(
        backend=backend, optimization_level=1, seed_transpiler=seed
    )
    circuit = manager.run(build_circuit(config, measure=True))
    progress(f"Submitting {shots} shots to {backend_name}; compiled depth {circuit.depth()}.")
    job = Sampler(mode=backend).run([circuit], shots=shots)
    progress(f"IBM job {job.job_id()} submitted. Waiting for results (queue time varies).")
    bits = job.result()[0].data.meas.get_bitstrings()
    if len(bits) != shots or any(len(bit) != config.qubits for bit in bits):
        raise RuntimeError("IBM returned an unexpected measurement shape.")
    return MeasurementBatch(list(bits), backend_name, job.job_id())


def split_outcome(bitstring: str, width: int) -> tuple[int, int]:
    """Qiskit prints highest-index bit first: lead | bass, q0 rightmost."""
    if len(bitstring) != 2 * width or set(bitstring) - {"0", "1"}:
        raise ValueError("Invalid measurement bitstring.")
    value = int(bitstring, 2)
    return value & ((1 << width) - 1), value >> width


def measurement_statistics(batch: MeasurementBatch, width: int) -> dict:
    pairs = [split_outcome(bits, width) for bits in batch.bitstrings]
    if not pairs:
        raise ValueError("No measurements received.")
    count = len(pairs)
    return {
        "shots": count,
        "register_agreement": sum(b == l for b, l in pairs) / count,
        "mean_bit_agreement": sum(width - (b ^ l).bit_count() for b, l in pairs) / (count * width),
        "pitch_bit_agreement": sum(3 - ((b ^ l) & 7).bit_count() for b, l in pairs) / (count * 3),
        "pitch_value_agreement": sum((b & 7) == (l & 7) for b, l in pairs) / count,
        "rhythm_bit_agreement": sum((b & 8) == (l & 8) for b, l in pairs) / count,
    }


def distribution_distance(left: MeasurementBatch, right: MeasurementBatch) -> float:
    """Total variation distance of empirical histograms; includes sampling noise."""
    a, b = left.counts, right.counts
    return 0.5 * sum(
        abs(a.get(key, 0) / len(left.bitstrings) - b.get(key, 0) / len(right.bitstrings))
        for key in a.keys() | b.keys()
    )


def ideal_diagnostics(config: QuantumConfig) -> dict:
    state = ideal_state(config)
    # Schmidt values across the entire bass/lead partition, without constructing
    # a 2**qubits by 2**qubits density matrix.
    amplitudes = np.asarray(state.data).reshape(2**config.width, 2**config.width)
    probabilities = np.linalg.svd(amplitudes, compute_uv=False) ** 2
    nonzero = probabilities[probabilities > 1e-12]
    entropy = float(-np.sum(nonzero * np.log2(nonzero)))
    return {"ideal_entanglement_entropy_bits": max(0.0, entropy)}
