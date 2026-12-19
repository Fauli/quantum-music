"""Eraser, Wildfire and Rewind. Only explicit submit spends Open Plan time."""
import argparse
import base64
import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
from qiskit import QuantumCircuit, qpy
from qiskit.transpiler import generate_preset_pass_manager
from hardware_run import open_service, write_json
from quantum_engine import connect_ibm

SHOTS = 1024
N = 15
MIDDLE = N // 2
ALPHA = np.pi / 6
TURN = 6
SITES = {'centre': MIDDLE, 'left': 3, 'right': 11, 'dark': None}
ACCOUNT = 'quantum-music-open'
CAP = 55


def eraser(index, erase):
    """q0 interferometer. q1 stores path information and is read in X or Z."""
    angle = (index - 24) * np.pi / 8
    qc = QuantumCircuit(2)
    qc.h(0)
    qc.cx(0, 1)
    qc.rz(angle, 0)
    qc.h(0)
    if erase:
        qc.h(1)
    return qc


def layer():
    """Kicked Ising. Fixed exterior spins 0 give one extra Z rotation at each end.

    For angle pi/2, RZZ equals CZ times S on both endpoints, up to a
    global phase. Including the exterior bonds each site therefore gets Z.
    """
    q = QuantumCircuit(N)
    q.rx(ALPHA, range(N))
    for offset in (0, 1):
        for i in range(offset, N-1, 2):
            q.cz(i, i+1)
    q.z(range(N))
    return q


def chain(site, forward, back=0, disturb=False):
    qc = QuantumCircuit(N)
    if site is not None:
        qc.x(site)
    step = layer()
    for _ in range(forward):
        qc.compose(step, inplace=True)
    if back:
        # Separate the halves even in the control so the compiler cannot
        # optimise away the very operations whose reversibility we measure.
        qc.barrier()
        if disturb:
            qc.z(MIDDLE)
        qc.barrier()
        for _ in range(back):
            qc.compose(step.inverse(), inplace=True)
    return qc


def circuits(suite):
    if suite == 'eraser':
        for i in range(48):
            for label in ('erase', 'path'):
                yield f'{label}-{i}', eraser(i, label == 'erase')
    elif suite == 'chain':
        for k in range(17):
            for label, site in SITES.items():
                yield f'{label}-{k}', chain(site, k)
        for k in range(1, 13):
            for j in (range(1, k+1) if k == TURN else [k]):
                for label in ('clean', 'flip'):
                    yield f'{label}-{k}-{j}', chain(MIDDLE, k, j, label == 'flip')
    else:
        raise ValueError(suite)


def layout_for(backend, n):
    """Select a connected line using reported calibrations, before collecting data."""
    graph = {q: set() for q in range(backend.num_qubits)}
    for a, b in backend.coupling_map.get_edges():
        graph[a].add(b)
        graph[b].add(a)
    def error(op, qs):
        spec = backend.target[op].get(qs)
        return spec.error if spec and spec.error is not None else 1.
    def grow(path, cost):
        i = path[-1]
        cost += error('measure', (i,)) + 14 * error('sx', (i,))
        if len(path) == n:
            yield cost, path
            return
        for j in sorted(graph[i]):
            if j not in path:
                yield from grow(path+[j], cost + 12 * error('cz', (i,j)))
    return min(candidate for i in graph for candidate in grow([i], 0))[1]


def compact(compiled, layout):
    """Check classical wiring and remove 141+ idle qubits for simulation."""
    n = len(layout)
    assert compiled.layout.final_index_layout() == layout
    assert compiled.num_clbits == n
    seen = []
    small = QuantumCircuit(n)
    for op in compiled.data:
        if op.operation.name == 'barrier':
            continue
        qs = [layout.index(compiled.find_bit(q).index) for q in op.qubits]
        if op.operation.name == 'measure':
            assert qs == [compiled.find_bit(op.clbits[0]).index]
            seen.extend(qs)
        else:
            assert not set(qs).intersection(seen)
            small.append(op.operation, qs)
    assert sorted(seen) == list(range(n))
    return small


def simulate(items):
    from qiskit_aer import AerSimulator
    sim = AerSimulator(method='statevector', max_parallel_threads=4)
    for qc in items:
        qc.save_probabilities()
    result = sim.run(items).result()
    return [np.array(result.data(i)['probabilities']) for i in range(len(items))]


def verify(suite, logical, compiled, layout):
    dense = [compact(q, layout) for q in compiled]
    n = len(logical)
    res = simulate([q.copy() for _, q in logical] + dense)
    bits = (np.arange(2**len(layout))[:,None] >> np.arange(len(layout))) & 1
    target = 1 << MIDDLE
    ideal, worst = {}, 0.
    for i, (key, q) in enumerate(logical):
        p, p2 = res[i], res[i+n]
        worst = max(worst, float(np.max(np.abs(p-p2))))
        np.testing.assert_allclose(p, p2, atol=1e-10, rtol=0)
        cz = compiled[i].count_ops().get('cz', 0)
        assert cz == q.count_ops().get('cz', 0) + q.count_ops().get('cx', 0)
        if suite == 'eraser':
            kind, index = key.split('-')
            c = np.cos((int(index)-24)*np.pi/8) if kind == 'erase' else 0
            np.testing.assert_allclose(p,np.array([1+c,1-c,1-c,1+c])/4,atol=1e-12)
            ideal[key] = p.round(10).tolist()
        else:
            if key.startswith('clean-') and key.split('-')[1] == key.split('-')[2]:
                assert abs(p[target]-1) < 1e-10
            ideal[key] = {'ones': (p @ bits).round(9).tolist(), 'home': round(float(p[target]),9)}
    return ideal, worst


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def prepare(root, suite, name):
    root.mkdir(parents=True, exist_ok=True)
    if (root/'submission.json').exists():
        raise RuntimeError('Already submitted')
    service, backend = open_service(name, ACCOUNT)
    data = list(circuits(suite))
    layout = layout_for(backend, data[0][1].num_qubits)
    print('Compiling', suite, len(data), 'layout', layout, flush=True)
    pm = generate_preset_pass_manager(backend=backend, optimization_level=1,
        seed_transpiler=17, initial_layout=layout, routing_method='none')
    compiled = pm.run([qc.measure_all(inplace=False) for _,qc in data], num_processes=1)
    ideal, worst = verify(suite, data, compiled, layout)
    specs = {}
    estimate = 2.
    for (key,_), item in zip(data, compiled, strict=True):
        duration = float(item.estimate_duration(backend.target))
        estimate += SHOTS*(backend.default_rep_delay+duration)
        specs[key] = dict(cz=item.count_ops().get('cz',0),depth=item.depth(),
                          duration=duration,ideal=ideal[key])
    if estimate > CAP-10:
        raise RuntimeError('Recheck cost')
    file = root/'circuits.qpy'
    with file.open('wb') as f:
        qpy.dump(compiled, f)
    plan = dict(schema='studio-trilogy/v1',suite=suite,backend=name,shots=SHOTS,
                layout=layout,compiled_sha256=sha(file),estimated_seconds=estimate,
                max_probability_difference=worst,experiments=specs)
    write_json(root/'prepared.json',plan)
    print('Estimated seconds',estimate,'max difference',worst,
          'available',service.usage()['usage_remaining_seconds'])


def submit(root, plan):
    from qiskit_ibm_runtime.executor_sampler import Sampler
    file = root/'circuits.qpy'
    if sha(file) != plan['compiled_sha256'] or plan['shots'] != SHOTS:
        raise RuntimeError('Preparation changed')
    with file.open('rb') as f:
        programs = qpy.load(f)
    if len(programs) != len(plan['experiments']) or plan['estimated_seconds'] > CAP-10:
        raise RuntimeError('Recheck circuits')
    service, backend = open_service(plan['backend'], ACCOUNT)
    if service.usage()['usage_remaining_seconds'] < CAP:
        raise RuntimeError('Not enough Open Plan time')
    sampler = Sampler(mode=backend, options={'max_execution_time': CAP,
        'dynamical_decoupling': {'enable':False},
        'twirling': {'enable_gates':False,'enable_measure':False},
        'environment': {'job_tags':['quantum-wave-studio','trilogy-'+plan['suite']]}})
    receipt = root/'submission.json'
    with receipt.open('x') as f:
        json.dump(dict(status='submitting',started=datetime.now(timezone.utc).isoformat()),f)
    job = sampler.run(programs, shots=SHOTS)
    write_json(receipt,dict(job_id=job.job_id(),backend=backend.name))
    print('Submitted', job.job_id())


def collect(root, plan):
    receipt = json.loads((root/'submission.json').read_text())
    if 'job_id' not in receipt:
        raise RuntimeError('Check IBM Workloads before proceeding. Do not resubmit.')
    job = connect_ibm(ACCOUNT).job(receipt['job_id'])
    status = str(job.status())
    print(job.job_id(),status)
    if status not in ('DONE','JobStatus.DONE'):
        return
    raw = {}
    for (key,spec),pub in zip(plan['experiments'].items(),job.result(),strict=True):
        shots = pub.data.meas.get_bitstrings()
        if len(shots)!=plan['shots'] or any(len(x)!=len(plan['layout']) or set(x)-set('01') for x in shots):
            raise ValueError('Unexpected bitstrings')
        raw[key] = shots
        # Little-endian unsigned words, stored in sampler order. q0 is bit 0.
        dtype = 'u1' if plan['suite']=='eraser' else '<u2'
        blob = np.array([int(b,2) for b in shots],dtype=dtype).tobytes()
        spec['words'] = base64.b64encode(blob).decode()
        spec['sha256'] = hashlib.sha256(blob).hexdigest()
    metrics = job.metrics()
    write_json(root/'raw.json',raw)
    write_json(root/'metrics.json',metrics)
    public = dict(**plan,job_id=job.job_id(),finished=metrics['timestamps']['finished'],
                  seconds=metrics['usage']['qpu_charge_time_seconds'])
    write_json(root/(plan['suite']+'.json'),public)
    print('QPU seconds',public['seconds'])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action',choices=['prepare','submit','collect'])
    parser.add_argument('suite',choices=['eraser','chain'])
    parser.add_argument('--output',type=Path,required=True)
    parser.add_argument('--backend',default='ibm_kingston')
    args = parser.parse_args()
    root = args.output/args.suite
    if args.action == 'prepare':
        prepare(root,args.suite,args.backend)
    else:
        plan = json.loads((root/'prepared.json').read_text())
        if plan['suite']!=args.suite:
            raise ValueError('Wrong plan')
        (submit if args.action=='submit' else collect)(root,plan)


if __name__ == '__main__':
    main()
