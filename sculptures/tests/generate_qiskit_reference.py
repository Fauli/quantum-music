"""Regenerate an independent gate-circuit reference. No accounts or QPU jobs.

Run from this folder with ../../.venv/bin/python generate_qiskit_reference.py.
"""
import json
from pathlib import Path
import numpy as np
import qiskit
from qiskit import QuantumCircuit
from qiskit.circuit.library import DiagonalGate, UnitaryGate
from qiskit.quantum_info import Statevector


def reference(p):
    size = p['size']
    bits = int(np.log2(size))
    coin, xs, ys = 0, list(range(1, bits + 1)), list(range(bits + 1, 2 * bits + 1))
    qc = QuantumCircuit(2 * bits + 1)
    qc.h(coin)
    qc.p(np.deg2rad(p['phase']), coin)
    if p.get('sources', 1) == 2:
        initial_x = np.zeros(size, dtype=complex)
        offset = min(4, size // 4)
        initial_x[size // 2 - offset] = 1 / np.sqrt(2)
        initial_x[size // 2 + offset] = np.exp(1j * np.deg2rad(p['sourcePhase'])) / np.sqrt(2)
        qc.initialize(initial_x, xs)
    else:
        qc.x(xs[-1])
    qc.x(ys[-1])
    shift = np.zeros((size * 2, size * 2), dtype=complex)
    for x in range(size):
        for c in range(2):
            target = (x + (1 if c == 0 else -1)) % size
            shift[target * 2 + c, x * 2 + c] = 1
    shift_gate = UnitaryGate(shift, label='conditional shift')
    phases = [np.exp(1j * p['lens'] * ((x - size // 2)**2 + (y - size // 2)**2) / 64)
              for y in range(size) for x in range(size)]
    for _ in range(p['steps']):
        for position in (xs, ys):
            qc.z(coin)
            qc.ry(2 * np.deg2rad(p['angle']), coin)
            qc.append(shift_gate, [coin] + position)
        if p['lens']:
            qc.append(DiagonalGate(phases), xs + ys)
    # Qiskit little endian: coin is bit 0, then x, then y.
    raw = Statevector.from_instruction(qc).probabilities()
    return (raw[0::2] + raw[1::2]).tolist()


cases = [
    dict(size=8, steps=3, angle=45, phase=90, lens=0),
    dict(size=8, steps=4, angle=32, phase=70, lens=0.7),
    dict(size=8, steps=9, angle=61, phase=185, lens=1.8),
    dict(size=8, steps=5, angle=42, phase=90, lens=0, sources=2, sourcePhase=0),
    dict(size=16, steps=8, angle=55, phase=50, lens=0.7, sources=2, sourcePhase=180),
]
output = {'generator': Path(__file__).name, 'qiskit': qiskit.__version__, 'cases': [
    {'parameters': p, 'probabilities': reference(p)} for p in cases]}
Path(__file__).with_name('qiskit-reference.json').write_text(json.dumps(output, indent=2) + '\n')
print(f'Generated {len(cases)} independent Qiskit reference cases.')
