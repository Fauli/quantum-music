"""Prepare, explicitly submit, or collect one small IBM wave-sculpture job.

All imports are inert: only the CLI's submit action spends QPU time. An output
directory with a saved job ID is never resubmitted. Credentials stay in the
music project's existing private account store.
"""
import argparse
from datetime import datetime, timezone
import hashlib
import json
import math
from pathlib import Path
import subprocess
import sys

import numpy as np
from qiskit import QuantumCircuit, qpy
from qiskit.circuit.library import StatePreparation
from qiskit.quantum_info import Statevector
from qiskit.transpiler import generate_preset_pass_manager

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from quantum_engine import connect_ibm

RECIPE = dict(id='duet-hardware', name='Duet · hardware edition',
              subtitle='An 8 × 8, three-step walk on real qubits',
              size=8, steps=3, angle=42, phase=90, lens=0,
              sources=2, sourcePhase=180, form='vessel', height=36,
              smoothing=0.6, material='jade', classical=False)


def write_json(path, data):
    path.write_text(json.dumps(data, indent=2, default=str) + '\n')


def controlled_add(qc, coin, position, direction, when):
    """A controlled +/-1 on a little-endian register, with no work qubits."""
    if when == 0:
        qc.x(coin)
    for target in reversed(range(len(position))):
        lower = position[:target]
        if direction == -1:
            for bit in lower:
                qc.x(bit)
        if lower:
            qc.mcx([coin] + lower, position[target])
        else:
            qc.cx(coin, position[target])
        if direction == -1:
            for bit in lower:
                qc.x(bit)
    if when == 0:
        qc.x(coin)


def build_compact_walk(config, *, prepare_coin=True):
    """Eliminate the two deterministic position-parity bits exactly.

    Both +/-1 moves flip parity. If old parity is even, only the -1 branch
    decrements the higher register; if odd, only +1 increments it. The missing
    low bits are reconstructed after measurement, not postselected.
    """
    size, steps = config['size'], config['steps']
    if size < 4 or size > 64 or size & (size - 1) or config['lens'] != 0:
        raise ValueError('Hardware builder supports power-of-two sizes 4–64 and lens=0')
    bits = int(math.log2(size)) - 1
    xs, ys = list(range(1, bits + 1)), list(range(bits + 1, 2 * bits + 1))
    qc = QuantumCircuit(2 * bits + 1, name='duet_wave_hardware')
    center, offset = size // 2, min(4, size // 4)
    origins = [center] if config['sources'] == 1 else [center - offset, center + offset]
    px, py = origins[0] % 2, center % 2
    if any(x % 2 != px for x in origins):
        raise ValueError('Starting positions must have a common parity')
    initial_x = np.zeros(size // 2, dtype=complex)
    for i, x in enumerate(origins):
        initial_x[x // 2] = np.exp(1j * i * np.deg2rad(config['sourcePhase'])) / np.sqrt(len(origins))
    if prepare_coin:
        qc.h(0)
        qc.p(np.deg2rad(config['phase']), 0)
    qc.append(StatePreparation(initial_x), xs)
    for j, bit in enumerate(ys):
        if (center // 2) & (1 << j):
            qc.x(bit)
    for _ in range(steps):
        for position, parity in [(xs, px), (ys, py)]:
            qc.z(0)
            qc.ry(2 * np.deg2rad(config['angle']), 0)
            controlled_add(qc, 0, position, -1 if parity == 0 else 1, 1 if parity == 0 else 0)
        px ^= 1
        py ^= 1
    return qc, {'x': px, 'y': py, 'compressed_bits_per_axis': bits}


def position_distribution(raw, size, encoding):
    bits = encoding['compressed_bits_per_axis']
    probabilities = np.zeros(size * size)
    for i, p in enumerate(raw):
        x = 2 * ((i >> 1) & ((1 << bits) - 1)) + encoding['x']
        y = 2 * ((i >> (1 + bits)) & ((1 << bits) - 1)) + encoding['y']
        probabilities[y * size + x] += p
    return probabilities


def check_against_browser(config, ideal):
    code = "import {simulateWalk} from './walk.mjs'; console.log(JSON.stringify(Array.from(simulateWalk(JSON.parse(process.argv[1])).probabilities)));"
    raw = subprocess.check_output(['node', '--input-type=module', '-e', code, json.dumps(config)], cwd=Path(__file__).parent, text=True)
    reference = np.array(json.loads(raw))
    error = float(np.max(np.abs(reference - ideal)))
    if error > 1e-12:
        raise RuntimeError(f'Circuit does not match browser model: {error}')
    return error


def open_service(backend_name, account):
    service = connect_ibm(account)
    backend = service.backend(backend_name)
    instance = service.active_instance()
    plan = next((i['plan'] for i in service.instances() if i['crn'] == instance), None)
    if plan != 'open':
        raise RuntimeError(f'This experiment requires the existing Open Plan, got {plan!r}')
    return service, backend


def prepare(args):
    args.output.mkdir(parents=True, exist_ok=True)
    if (args.output / 'submission.json').exists():
        raise RuntimeError('This directory already contains a submission; collect it instead')
    config = RECIPE.copy()
    circuit, encoding = build_compact_walk(config)
    ideal = position_distribution(Statevector.from_instruction(circuit).probabilities(), config['size'], encoding)
    error = check_against_browser(config, ideal)
    _, backend = open_service(args.backend, args.account)
    measured = circuit.copy(); measured.measure_all()
    manager = generate_preset_pass_manager(backend=backend, optimization_level=3, seed_transpiler=41, scheduling_method='alap')
    compiled = manager.run(measured)
    duration = float(compiled.estimate_duration(backend.target))
    estimated = 2 + args.shots * (backend.default_rep_delay + duration)
    if estimated > 15:
        raise RuntimeError(f'Estimate {estimated:.1f}s exceeds the 15s experiment budget')
    for name, item in [('logical', circuit), ('compiled', compiled)]:
        with (args.output / f'{name}.qpy').open('wb') as f:
            qpy.dump(item, f)
    digest = hashlib.sha256((args.output / 'compiled.qpy').read_bytes()).hexdigest()
    plan = {
        'recipe': config, 'backend': backend.name, 'shots': args.shots,
        'physical_qubits': circuit.num_qubits, 'logical_grid_qubits': 2 * int(math.log2(config['size'])) + 1,
        'encoding': encoding, 'compiled_depth': compiled.depth(),
        'compiled_operations': dict(compiled.count_ops()),
        'physical_layout': compiled.layout.final_index_layout(),
        'circuit_duration_seconds': duration, 'estimated_qpu_seconds': estimated,
        'max_execution_time_seconds': 30, 'qiskit_browser_max_error': error,
        'compiled_sha256': digest, 'ideal_probabilities': ideal.tolist(),
        'error_suppression': 'disabled', 'error_mitigation': 'none', 'postselection': 'none',
        'prepared_at': datetime.now(timezone.utc).isoformat()
    }
    write_json(args.output / 'prepared.json', plan)
    (args.output / 'logical-circuit.txt').write_text(str(circuit.draw(output='text', fold=110)) + '\n')
    (args.output / 'compiled-circuit.txt').write_text(str(compiled.draw(output='text', fold=130, idle_wires=False)) + '\n')
    print(json.dumps({k: v for k, v in plan.items() if k not in ['ideal_probabilities', 'recipe']}, indent=2), flush=True)


def submit(args):
    from qiskit_ibm_runtime.executor_sampler import Sampler
    submission = args.output / 'submission.json'
    if submission.exists():
        raise RuntimeError('A submission already exists; use collect, never resubmit')
    plan = json.loads((args.output / 'prepared.json').read_text())
    compiled_path = args.output / 'compiled.qpy'
    if hashlib.sha256(compiled_path.read_bytes()).hexdigest() != plan['compiled_sha256']:
        raise RuntimeError('Compiled circuit changed after preparation')
    with compiled_path.open('rb') as f:
        circuit = qpy.load(f)[0]
    service, backend = open_service(plan['backend'], args.account)
    # Create an exclusive intent record before crossing the remote side-effect
    # boundary. A failed call must be reconciled against IBM, not blindly retried.
    with submission.open('x') as f:
        json.dump({'status': 'submitting', 'backend': plan['backend'], 'started_at': datetime.now(timezone.utc).isoformat()}, f)
    sampler = Sampler(mode=backend, options={
        'max_execution_time': plan['max_execution_time_seconds'],
        'dynamical_decoupling': {'enable': False},
        'twirling': {'enable_gates': False, 'enable_measure': False},
        'environment': {'job_tags': ['quantum-wave-sculpture', 'duet-8x8-3steps']}
    })
    job = sampler.run([circuit], shots=plan['shots'])
    write_json(submission, {'job_id': job.job_id(), 'backend': backend.name, 'shots': plan['shots'], 'status': str(job.status()), 'submitted_at': datetime.now(timezone.utc).isoformat()})
    print(f'IBM job {job.job_id()} submitted.', flush=True)


def collect(args):
    plan = json.loads((args.output / 'prepared.json').read_text())
    saved = json.loads((args.output / 'submission.json').read_text())
    if not saved.get('job_id'):
        raise RuntimeError('Submission outcome needs reconciliation in IBM; do not resubmit')
    service = connect_ibm(args.account)
    job = service.job(saved['job_id'])
    status = str(job.status())
    print(f'{saved["job_id"]}: {status}', flush=True)
    if status not in ('DONE', 'JobStatus.DONE'):
        if status in ('ERROR', 'CANCELLED', 'JobStatus.ERROR', 'JobStatus.CANCELLED'):
            raise RuntimeError(f'IBM job ended: {status}; {job.error_message()}')
        return
    results = job.result()
    bits = results[0].data.meas.get_bitstrings()
    if len(bits) != plan['shots'] or any(len(b) != plan['physical_qubits'] for b in bits):
        raise RuntimeError('Unexpected hardware result shape')
    counts = results[0].data.meas.get_counts()
    raw = np.zeros(2 ** plan['physical_qubits'])
    for bitstring, count in counts.items():
        raw[int(bitstring, 2)] = count / len(bits)
    observed = position_distribution(raw, plan['recipe']['size'], plan['encoding'])
    ideal = np.array(plan['ideal_probabilities'])
    rng = np.random.default_rng(20261211)
    sampling = rng.multinomial(len(bits), ideal / ideal.sum(), size=2000) / len(bits)
    distances = np.abs(sampling - ideal).sum(axis=1) / 2
    finite = sampling[0]
    metrics = job.metrics()
    comparison = {
        'schema': 'quantum-wave-hardware-comparison/v1', 'recipe': plan['recipe'],
        'job_id': job.job_id(), 'backend': plan['backend'], 'shots': len(bits),
        'physical_qubits': plan['physical_qubits'], 'encoding': plan['encoding'],
        'compiled_depth': plan['compiled_depth'], 'compiled_operations': plan['compiled_operations'],
        'physical_layout': plan['physical_layout'],
        'compiled_sha256': plan['compiled_sha256'],
        'prepared_at': plan['prepared_at'],
        'submitted_at': saved.get('submitted_at'),
        'ideal_probabilities': ideal.tolist(), 'hardware_probabilities': observed.tolist(),
        'sampled_ideal_probabilities': finite.tolist(),
        'total_variation_distance': float(np.abs(observed - ideal).sum() / 2),
        'sampling_only_tv_median': float(np.median(distances)),
        'sampling_only_tv_95_range': np.quantile(distances, [0.025, 0.975]).tolist(),
        'sampling_baseline_trials': 2000, 'sampling_seed': 20261211,
        'raw_counts': counts, 'raw_bitstrings': bits,
        'qpu_usage': metrics.get('usage'), 'hardware_metrics': metrics,
        'provenance': 'One real IBM job; raw counts; no postselection or error mitigation.',
        'scale_note': 'Small periodic 8x8 hardware edition, not the 64x64/20-step gallery Duet.',
        'collected_at': datetime.now(timezone.utc).isoformat()
    }
    write_json(args.output / 'comparison.json', comparison)
    write_json(args.output / 'hardware-metrics.json', metrics)
    print(json.dumps({k: comparison[k] for k in ['job_id', 'shots', 'total_variation_distance', 'sampling_only_tv_95_range', 'qpu_usage']}, indent=2), flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=['prepare', 'submit', 'collect'])
    parser.add_argument('--output', type=Path, required=True)
    parser.add_argument('--backend', default='ibm_kingston')
    parser.add_argument('--account', default='quantum-music-open')
    parser.add_argument('--shots', type=int, default=8192)
    args = parser.parse_args()
    if not 1024 <= args.shots <= 8192:
        parser.error('shots must be between 1024 and 8192')
    {'prepare': prepare, 'submit': submit, 'collect': collect}[args.action](args)


if __name__ == '__main__':
    main()
