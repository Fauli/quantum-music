"""Two fixed classroom examples with eight readout bins each.

N=15 follows IBM's controlled swaps, N=21 uses the three-state encoding
from Skosana & Tame (arXiv:2103.13855). These circuits encode known cycles.
They are not a general implementation of modular arithmetic.
"""
import argparse
import base64
import hashlib
import json
from pathlib import Path

import numpy as np
from qiskit import QuantumCircuit, qpy
from qiskit.circuit.library import QFTGate
from qiskit.quantum_info import Statevector
from qiskit.transpiler import generate_preset_pass_manager

from hardware_run import open_service, write_json
from quantum_engine import connect_ibm

ACCOUNT = 'quantum-music-open'
CHIP = 'ibm_kingston'
SHOTS = 4096
CAP = 24
LABELS = {'15': [1, 2, 4, 8] * 2, '21': [0, 1, 2, 0, 1, 2, 0, 1]}


def lesson(number, mix):
    """Low three bits select the step. Upper bits store the toy label."""
    if number not in LABELS:
        raise ValueError('The two classroom examples are 15 and 21')
    q = QuantumCircuit(7 if number == '15' else 5)
    q.h([0, 1, 2])
    if number == '15':
        # In four bits, multiplying by two modulo 15 rotates a single 1.
        q.x(3)
        for i in (5, 4, 3):
            q.cswap(0, i, i + 1)
        q.cswap(1, 4, 6)
        q.cswap(1, 3, 5)
        # Multiplication by 16 is the identity here.
    else:
        # Codes 00, 01 and 10 stand for 1, 4 and 16 respectively.
        # The fourth code is unused. The two transpositions run in
        # opposite order for the two-step and four-step powers.
        q.cx(0, 3)
        for c, other, target in [(1, 3, 4), (1, 4, 3), (2, 4, 3), (2, 3, 4)]:
            q.x(other)
            q.ccx(c, other, target)
            q.x(other)
    q.barrier()
    if mix:
        q.append(QFTGate(3).inverse(), [0, 1, 2])
    return q


def reference(number, mix):
    # Independent exact joint state for the eight steps in the lesson.
    state = np.zeros((16 if number == '15' else 4, 8), dtype=complex)
    state[LABELS[number], range(8)] = 1 / np.sqrt(8)
    if mix:
        state = np.fft.fft(state, axis=1, norm='ortho')
    return state.flatten()


def check_compiled(program, width):
    # Restore logical order, including routing swaps and the actual wiring
    # to classical bits. Simulate only the physical wires that were used.
    wires = sorted({program.find_bit(b).index for op in program.data
                    if op.operation.name != 'barrier' for b in op.qubits})
    if len(wires) > 14:
        raise RuntimeError('Unexpected number of active wires')
    small = QuantumCircuit(len(wires))
    reads = {}
    for op in program.data:
        if op.operation.name == 'barrier':
            continue
        bits = [wires.index(program.find_bit(b).index) for b in op.qubits]
        if op.operation.name == 'measure':
            reads[program.find_bit(op.clbits[0]).index] = bits[0]
        else:
            if set(bits) & set(reads.values()):
                raise ValueError('Operations after readout')
            small.append(op.operation, bits)
    order = [reads[i] for i in range(width)]
    if [wires[i] for i in order] != program.layout.final_index_layout():
        raise ValueError('Incorrect readout')
    return Statevector.from_instruction(small).probabilities(order), wires


def digest(data):
    return hashlib.sha256(data).hexdigest()


def prepare(out):
    out.mkdir(exist_ok=True, parents=True)
    if (out/'receipt.json').exists():
        raise RuntimeError('This folder already has a job')
    service, backend = open_service(CHIP, ACCOUNT)
    programs, results = [], {}
    estimate = 2.
    for number in LABELS:
        for mix in (False, True):
            key = number + ('-mix' if mix else '-direct')
            circuit = lesson(number, mix)
            ideal = reference(number, mix)
            if not Statevector.from_instruction(circuit).equiv(Statevector(ideal)):
                raise ValueError('Unexpected state for ' + key)
            measured = circuit.measure_all(inplace=False)
            pm = generate_preset_pass_manager(backend=backend, optimization_level=3, seed_transpiler=47)
            program = pm.run(measured)
            probs, wires = check_compiled(program, circuit.num_qubits)
            np.testing.assert_allclose(probs, np.abs(ideal)**2, rtol=0, atol=1e-10)
            estimate += SHOTS * (program.estimate_duration(backend.target) + backend.default_rep_delay)
            programs.append(program)
            odds = (np.abs(ideal.reshape(-1, 8))**2).sum(axis=0).round(12).tolist()
            info = dict(qubits=circuit.num_qubits, active=wires, readout=program.layout.final_index_layout(),
                        depth=program.depth(), cz=program.count_ops().get('cz', 0), ideal=odds)
            print(key, info, flush=True)
            results[key] = info
    with (out/'programs.qpy').open('wb') as f:
        qpy.dump(programs, f)
    plan = dict(schema='studio-periods/v1', backend=CHIP, programmable=backend.num_qubits,
                shots=SHOTS, experiments=results, estimate=estimate,
                compiled_sha256=digest((out/'programs.qpy').read_bytes()))
    write_json(out/'plan.json', plan)
    print('Estimated seconds', estimate, 'remaining', service.usage()['usage_remaining_seconds'])


def submit(out):
    from qiskit_ibm_runtime.executor_sampler import Sampler
    plan = json.loads((out/'plan.json').read_text())
    if plan['compiled_sha256'] != digest((out/'programs.qpy').read_bytes()) or plan['estimate'] > CAP-5:
        raise RuntimeError('Recheck job before submitting')
    with (out/'programs.qpy').open('rb') as f:
        programs = qpy.load(f)
    if len(programs) != 4 or plan['shots'] != SHOTS or plan['backend'] != CHIP:
        raise RuntimeError('Inconsistent job size')
    service, backend = open_service(CHIP, ACCOUNT)
    if service.usage()['usage_remaining_seconds'] < CAP:
        raise RuntimeError('Not enough Open Plan time')
    sampler = Sampler(mode=backend, options={'max_execution_time': CAP,
        'dynamical_decoupling': {'enable': False},
        'twirling': {'enable_gates': False, 'enable_measure': False},
        'environment': {'job_tags': ['quantum-wave-studio', 'classroom-periods']}})
    receipt = out/'receipt.json'
    with receipt.open('x') as f:
        json.dump({'status': 'submitting'}, f)
    job = sampler.run(programs, shots=SHOTS)
    write_json(receipt, {'job_id': job.job_id()})
    print(job.job_id())


def collect(out):
    receipt = json.loads((out/'receipt.json').read_text())
    if 'job_id' not in receipt:
        raise RuntimeError('Check IBM Workloads before proceeding. Do not resubmit.')
    job = connect_ibm(ACCOUNT).job(receipt['job_id'])
    status = str(job.status())
    print(job.job_id(), status)
    if status not in ('DONE', 'JobStatus.DONE'):
        return
    plan = json.loads((out/'plan.json').read_text())
    raw = {}
    for (key, spec), pub in zip(plan['experiments'].items(), job.result(), strict=True):
        words = pub.data.meas.get_bitstrings()
        if len(words) != SHOTS or any(len(w) != spec['qubits'] or set(w)-set('01') for w in words):
            raise ValueError('Unexpected shot format')
        raw[key] = words
        data = bytes(int(w, 2) for w in words)
        spec.update(words=base64.b64encode(data).decode(), sha256=digest(data))
        print(key, np.bincount([n & 7 for n in data], minlength=8))
    metrics = job.metrics()
    write_json(out/'raw.json', raw)
    write_json(out/'metrics.json', metrics)
    plan.update(job_id=job.job_id(), seconds=metrics['usage']['qpu_charge_time_seconds'],
                finished=metrics['timestamps']['finished'])
    write_json(out/'periods.json', plan)
    print('Charged seconds', plan['seconds'])


if __name__ == '__main__':
    actions = dict(prepare=prepare, submit=submit, collect=collect)
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=actions.keys())
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    actions[args.action](args.output)
