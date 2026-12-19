"""Record all 16 Singing Braid scores on a single IBM qubit. Only submit spends time."""
import argparse
from datetime import datetime, timezone
from hashlib import sha256
import json
from math import pi
from pathlib import Path

from qiskit import QuantumCircuit, qpy
from qiskit.quantum_info import Statevector, Operator
from qiskit.transpiler import generate_preset_pass_manager
from hardware_run import open_service, write_json
from quantum_engine import connect_ibm

ACCOUNT = 'quantum-music-open'
CHIP = 'ibm_kingston'
SHOTS = 2048
CODES = [format(i, '04b') for i in range(16)]
CAP = 24


def braid(code):
    """0 = upper strand over, 1 = under. Read crossings left to right."""
    if code not in CODES:
        raise ValueError(code)
    circuit = QuantumCircuit(1, name='braid_' + code)
    for i, bit in enumerate(code):
        if i:
            circuit.barrier()
        theta = (1 if bit == '0' else -1) * pi / 2
        if i in (0, 3):
            circuit.rx(theta, 0)
        else:
            circuit.rz(theta, 0)
        p = Statevector(circuit).probabilities()[1]
        if abs(p - (0.5 if i < 3 else code.count('1') % 2)) > 1e-10:
            raise ValueError('Incorrect interference pattern')
    return circuit


def check(circuit, code, index):
    """Check each transpiled exchange independently on the selected wire."""
    pieces = [QuantumCircuit(1)]
    for item in circuit.data:
        if [circuit.find_bit(q).index for q in item.qubits] != [index]:
            raise ValueError('Unexpected hardware placement')
        op = item.operation
        if op.name == 'barrier':
            pieces.append(QuantumCircuit(1))
        elif op.name != 'measure':
            pieces[-1].append(op, [0])
    expected = [item.operation for item in braid(code).data if item.operation.name != 'barrier']
    if (len(pieces) != 5 or circuit.count_ops().get('measure') != 1
            or circuit.data[-1].operation.name != 'measure'
            or any(not Operator(part).equiv(Operator(gate))
                   for part, gate in zip(pieces[:4], expected, strict=True))):
        raise ValueError('Transpilation changed a crossing')


def prepare(path):
    path.mkdir(exist_ok=True, parents=True)
    service, backend = open_service(CHIP, ACCOUNT)
    remaining = service.usage().get('usage_remaining_seconds')
    print('Open Plan seconds remaining', remaining)
    if remaining is not None and remaining < CAP:
        raise RuntimeError('Insufficient remaining time')
    if not backend.status().operational:
        raise RuntimeError('Backend not available')
    # Select once before running. No sampling, ranking or discarding results.
    error, wire = min((v.error, q) for (q,), v in backend.target['measure'].items()
                      if v and v.error is not None and backend.properties().is_qubit_operational(q))
    pm = generate_preset_pass_manager(backend=backend, initial_layout=[wire],
                                      optimization_level=0, seed_transpiler=41)
    circuits = []
    estimate = 2
    for code in CODES:
        circuit = pm.run(braid(code).measure_all(inplace=False))
        check(circuit, code, wire)
        circuits.append(circuit)
        estimate += SHOTS * (backend.default_rep_delay + circuit.estimate_duration(backend.target))
    if estimate > CAP:
        raise RuntimeError('Over budget')
    file = path / 'compiled.qpy'
    with file.open('wb') as f:
        qpy.dump(circuits, f)
    plan = dict(schema='singing-braid/v1', backend=CHIP, qubit=wire, codes=CODES,
                shots=SHOTS, estimated_seconds=estimate, calibration_readout_error=error,
                compiled_sha256=sha256(file.read_bytes()).hexdigest())
    write_json(path / 'prepared.json', plan)
    print('Verified', len(circuits), 'circuits on qubit', wire, 'estimated seconds', estimate)


def submit(path, plan):
    from qiskit_ibm_runtime.executor_sampler import Sampler
    file = path / 'compiled.qpy'
    if (sha256(file.read_bytes()).hexdigest() != plan['compiled_sha256']
            or plan['codes'] != CODES or plan['shots'] != SHOTS
            or plan['backend'] != CHIP or plan['estimated_seconds'] > CAP):
        raise ValueError('Unexpected plan')
    with file.open('rb') as f:
        circuits = qpy.load(f)
    for circuit, code in zip(circuits, CODES, strict=True):
        check(circuit, code, plan['qubit'])
    _, backend = open_service(CHIP, ACCOUNT)
    sampler = Sampler(mode=backend, options={
        'max_execution_time': CAP, 'dynamical_decoupling': {'enable': False},
        'twirling': {'enable_gates': False, 'enable_measure': False},
        'environment': {'job_tags': ['quantum-wave-sculpture', 'singing-braid-v1']}})
    record = path / 'submission.json'
    with record.open('x') as f:
        json.dump(dict(status='submitting', time=datetime.now(timezone.utc).isoformat()), f)
    job = sampler.run(circuits, shots=SHOTS)
    write_json(record, dict(job_id=job.job_id(), backend=backend.name))
    print('Submitted', job.job_id())


def collect(path, plan):
    record = json.loads((path / 'submission.json').read_text())
    if not record.get('job_id'):
        raise RuntimeError('Check IBM Workloads for this submission before proceeding')
    job = connect_ibm(ACCOUNT).job(record['job_id'])
    print(job.job_id(), job.status(), flush=True)
    result = job.result(timeout=600)
    recordings = {}
    for code, pub in zip(plan['codes'], result, strict=True):
        shots = pub.data.meas.get_bitstrings()
        if len(shots) != plan['shots'] or not set(shots) <= {'0', '1'}:
            raise ValueError('Unexpected shot list')
        bits = ''.join(shots)
        recordings[code] = dict(bits=bits, sha256=sha256(bits.encode()).hexdigest())
        print(code, 'ideal', code.count('1') % 2, 'measured ones', bits.count('1'))
    metrics = job.metrics()
    write_json(path / 'metrics.json', metrics)
    data = dict(**plan, job_id=job.job_id(), finished=metrics['timestamps']['finished'],
                seconds=metrics['usage']['qpu_charge_time_seconds'], recordings=recordings)
    write_json(path / 'braid.json', data)
    print('QPU seconds', data['seconds'])


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=['prepare', 'submit', 'collect'])
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    if args.action != 'collect' and (args.output / 'submission.json').exists():
        raise RuntimeError('Already submitted. Use collect.')
    if args.action == 'prepare':
        prepare(args.output)
    else:
        (collect if args.action == 'collect' else submit)(args.output, json.loads(
            (args.output / 'prepared.json').read_text()))
