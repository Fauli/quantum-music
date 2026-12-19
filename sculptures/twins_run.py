"""One offline-verifiable recording of Entangled Twins. Only submit spends QPU time."""
import argparse
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path

import numpy as np
from qiskit import QuantumCircuit, qpy
from qiskit.quantum_info import Statevector
from qiskit.transpiler import generate_preset_pass_manager
from hardware_run import RECIPE, build_compact_walk, open_service, write_json
from quantum_engine import connect_ibm

SETTINGS = [(0, 45), (0, -45), (90, 45), (90, -45)]
NAMES = ['twins', 'independent', 'test00', 'test01', 'test10', 'test11']
SHOTS = 8192  # Executor Sampler uses one shot count across a job.


def pair(linked):
    """The low five bits are the left walk. Only the coin preparation differs."""
    walk, _ = build_compact_walk(RECIPE, prepare_coin=False)
    qc = QuantumCircuit(10)
    if linked:
        qc.h(0)
        qc.cx(0, 5)
    else:
        for i in (0, 5):
            qc.h(i)
            qc.s(i)
    qc.barrier()
    qc.compose(walk, range(5), inplace=True)
    qc.compose(walk, range(5, 10), inplace=True)
    return qc


def check_pair(a, b):
    """Use fresh Bell pairs, before any walk. Rotate the axes back to Z."""
    qc = QuantumCircuit(2)
    qc.h(0)
    qc.cx(0, 1)
    qc.barrier()
    qc.ry(-np.deg2rad(a), 0)
    qc.ry(-np.deg2rad(b), 1)
    return qc


def ideal_results():
    out = {}
    values = np.arange(32)
    for linked, name in zip((True, False), NAMES):
        p = Statevector.from_instruction(pair(linked)).probabilities().reshape(32, 32)
        out[name] = {}
        for label, group in [('square', values >> 1), ('row', values >> 3), ('direction', values & 1)]:
            out[name][label] = float(p[group[:, None] == group[None, :]].sum())
    return out


def digest(data):
    return hashlib.sha256(data).hexdigest()


def compile_for(backend):
    def compile_one(circuit, seed, layout=None):
        pm = generate_preset_pass_manager(backend=backend, optimization_level=3,
            seed_transpiler=seed, scheduling_method='alap', initial_layout=layout)
        return pm.run(circuit.measure_all(inplace=False))

    # Use adjacent initial coins so the four short circuits can address that
    # same physical pair. Select on compilation cost, never on measured results.
    edges = set(backend.coupling_map.get_edges())
    choices = []
    for seed in (41, 19, 7, 11, 23, 5, 17, 31):
        main = compile_one(pair(True), seed)
        layout = main.layout.initial_index_layout(filter_ancillas=True)
        coins = [layout[0], layout[5]]
        if tuple(coins) in edges or tuple(reversed(coins)) in edges:
            choices.append((main.count_ops()['cz'], seed, main, layout, coins))
    if not choices:
        raise RuntimeError('No adjacent coin placement found')
    _, seed, main, layout, coins = min(choices, key=lambda v: v[0])
    return [main, compile_one(pair(False), seed, layout),
            *[compile_one(check_pair(a, b), seed, coins) for a, b in SETTINGS]]


def prepare(args):
    path = args.output
    path.mkdir(parents=True, exist_ok=True)
    if (path / 'submission.json').exists():
        raise RuntimeError('Already submitted. Use collect.')
    _, backend = open_service('ibm_kingston', args.account)
    circuits = compile_for(backend)
    details = []
    estimate = 2
    for name, circuit in zip(NAMES, circuits, strict=True):
        shots = SHOTS
        duration = float(circuit.estimate_duration(backend.target))
        estimate += (backend.default_rep_delay + duration) * shots
        details.append(dict(name=name, shots=shots, cz=circuit.count_ops()['cz'],
            depth=circuit.depth(), seconds_per_circuit=duration,
            initial=circuit.layout.initial_index_layout(filter_ancillas=True),
            final=circuit.layout.final_index_layout()))
    if estimate > 15:
        raise RuntimeError('Over budget')
    with (path / 'circuits.qpy').open('wb') as f:
        qpy.dump(circuits, f)
    plan = dict(schema='entangled-twins/v1', recipe=RECIPE, backend=backend.name,
        circuits=details, axes_degrees=SETTINGS, ideal=ideal_results(),
        compiled_sha256=digest((path / 'circuits.qpy').read_bytes()),
        estimated_seconds=estimate)
    write_json(path / 'prepared.json', plan)
    print(json.dumps(plan, indent=2))


def submit(args, plan):
    from qiskit_ibm_runtime.executor_sampler import Sampler
    path = args.output
    filename = path / 'circuits.qpy'
    if digest(filename.read_bytes()) != plan['compiled_sha256']:
        raise RuntimeError('Prepared circuits changed')
    with filename.open('rb') as f:
        circuits = qpy.load(f)
    _, backend = open_service(plan['backend'], args.account)
    sampler = Sampler(mode=backend, options={
        'max_execution_time': 30, 'dynamical_decoupling': {'enable': False},
        'twirling': {'enable_gates': False, 'enable_measure': False},
        'environment': {'job_tags': ['quantum-wave-sculpture', 'entangled-twins-v1']}})
    if len(circuits) != len(NAMES) or any(c['shots'] != SHOTS for c in plan['circuits']):
        raise RuntimeError('Run prepare with the current shot count first.')
    record = path / 'submission.json'
    with record.open('x') as f:
        json.dump(dict(status='submitting', time=datetime.now(timezone.utc).isoformat()), f)
    job = sampler.run(circuits, shots=SHOTS)
    write_json(record, dict(job_id=job.job_id(), backend=backend.name))
    print('Submitted', job.job_id())


def collect(args, plan):
    path = args.output
    record = json.loads((path / 'submission.json').read_text())
    if not record.get('job_id'):
        raise RuntimeError('Check IBM Workloads before proceeding. Do not resubmit.')
    job = connect_ibm(args.account).job(record['job_id'])
    status = str(job.status())
    print(job.job_id(), status)
    if status not in ('DONE', 'JobStatus.DONE'):
        return
    raw, orders, tests = {}, {}, []
    for spec, result in zip(plan['circuits'], job.result(), strict=True):
        bits = result.data.meas.get_bitstrings()
        width = len(spec['initial'])
        if len(bits) != spec['shots'] or any(len(b) != width or set(b) - set('01') for b in bits):
            raise RuntimeError('Unexpected results')
        raw[spec['name']] = bits
        if width == 10:
            # Two base-32 symbols per shot, left then right. Never reorder shots.
            symbols = '0123456789ABCDEFGHIJKLMNOPQRSTUV'
            order = ''.join(symbols[int(b[5:], 2)] + symbols[int(b[:5], 2)] for b in bits)
            orders[spec['name']] = dict(order=order, sha256=digest(order.encode()))
        else:
            tests.append(result.data.meas.get_counts())
    metrics = job.metrics()
    write_json(path / 'raw.json', raw)
    write_json(path / 'metrics.json', metrics)
    data = dict(**plan, job_id=job.job_id(), finished=metrics['timestamps']['finished'],
                seconds=metrics['usage']['qpu_charge_time_seconds'], recordings=orders, checks=tests)
    write_json(path / 'twins.json', data)
    print('QPU seconds', data['seconds'], 'check counts', tests)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=['prepare', 'submit', 'collect'])
    parser.add_argument('--account', default='quantum-music-open')
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    if args.action == 'prepare':
        prepare(args)
    else:
        plan = json.loads((args.output / 'prepared.json').read_text())
        (submit if args.action == 'submit' else collect)(args, plan)


if __name__ == '__main__':
    main()
