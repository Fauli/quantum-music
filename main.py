#!/usr/bin/env python3
"""Quantum Interference Music: coherent circuits to techno or ambient MIDI."""

import argparse
import csv
from dataclasses import asdict
from importlib.metadata import version
import json
from pathlib import Path
import sys

from qiskit.exceptions import QiskitError

from midi_output import write_midi
from quantum_engine import (
    QuantumConfig, build_circuit, distribution_distance, ideal_diagnostics,
    measurement_statistics, sample_ibm, sample_simulator, validate_shots,
)
from sequencer import MODES, PROGRESSIONS, ROOTS, SCALES, TICKS_PER_BEAT, SequenceConfig, sequence

PRESETS = {
    "balanced": {"superposition": 1.0, "interference": 0.25, "entanglement": 0.85},
    "locked": {"superposition": 1.0, "interference": 0.0, "entanglement": 1.0},
    "opposed": {"superposition": 1.0, "interference": 1.0, "entanglement": 1.0},
    "independent": {"superposition": 1.0, "interference": 0.5, "entanglement": 0.0},
}
# Preserve the original circuit preset name for existing commands.
PRESETS["techno"] = PRESETS["balanced"]


def parser() -> argparse.ArgumentParser:
    cli = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.ArgumentDefaultsHelpFormatter)
    cli.add_argument("--mode", choices=MODES, default="techno", help="musical style")
    cli.add_argument("--output", type=Path, help="defaults to output/quantum-MODE.mid")
    cli.add_argument("--preset", choices=PRESETS, default="balanced", help="quantum circuit settings, independent of mode")
    cli.add_argument("--qubits", type=int, choices=(8, 10, 12, 14, 16), default=8)
    for control in ("superposition", "interference", "entanglement"):
        cli.add_argument(f"--{control}", type=float, help="0–1; overrides the preset")
    cli.add_argument("--steps", type=int, default=8, help="steps per pattern: sixteenths in techno, half notes in ambient")
    cli.add_argument("--repeats", type=int, default=4, help="number of patterns; reuse measurements unless --evolve")
    cli.add_argument("--shots", type=int, default=1024, help="measurement samples; at least steps, or steps × repeats with --evolve")
    cli.add_argument("--bpm", type=float, help="defaults to 128 in techno, 72 in ambient")
    cli.add_argument("--root", choices=ROOTS, default="C")
    cli.add_argument("--scale", choices=SCALES, default="minor")
    cli.add_argument("--swing", type=float, default=0.0, help="odd-step delay, 0–0.45")
    cli.add_argument("--spice", type=float, default=0.35, help="0–1: pickups/passing notes in techno, seventh/ninth chords in ambient")
    cli.add_argument("--progression", choices=PROGRESSIONS, default="static", help="cycle moves through scale degrees 1–6–3–7")
    cli.add_argument("--evolve", action="store_true", help="use fresh measurements for every repeat; requires shots >= steps × repeats")
    cli.add_argument("--seed", type=int, help="reproducible simulator sampling and IBM transpilation")
    cli.add_argument("--preview", action="store_true", help="also render a simple synth WAV")
    cli.add_argument("--show-circuit", action="store_true")
    cli.add_argument("--backend", choices=("simulator", "ibm", "compare"), default="simulator")
    cli.add_argument("--ibm-backend", help="explicit IBM QPU name; required for ibm/compare")
    cli.add_argument("--ibm-account", help="optional name of a saved Qiskit account")
    return cli


def save_result(path, batch, quantum, musical, seed, preview, diagnostics):
    tracks = sequence(batch.bitstrings, quantum.width, musical)
    write_midi(path, tracks, musical)
    report = {
        "format_version": 3,
        "quantum": asdict(quantum), "sequence": asdict(musical),
        "step_beats": musical.step_ticks / TICKS_PER_BEAT,
        "backend": batch.backend, "job_id": batch.job_id,
        "simulator_sampling_seed": seed if batch.backend == "ideal simulator" else None,
        "transpiler_seed": seed if batch.backend != "ideal simulator" else None,
        "versions": {name: version(name) for name in ("qiskit", "mido", "numpy")},
        "counts": batch.counts, "sampled_bitstrings": batch.bitstrings,
        "pattern_bitstrings": batch.bitstrings[:musical.steps],
        "used_bitstrings": batch.bitstrings[:musical.required_shots],
        "note_trace_file": path.with_suffix(".notes.csv").name,
        "statistics": measurement_statistics(batch, quantum.width),
        "ideal_circuit_diagnostics": diagnostics,
        "note_counts": {name: len(notes) for name, notes in tracks.items()},
        "bit_order": "lead | bass; bit 0 is rightmost in each register",
    }
    path.with_suffix(".json").write_text(json.dumps(report, indent=2) + "\n")
    with path.with_suffix(".notes.csv").open("w", newline="") as trace:
        writer = csv.writer(trace)
        writer.writerow(("track", "step_zero_based", "measurement_index", "measurement_bits",
                         "midi_channel", "midi_note", "start_ticks", "duration_ticks", "velocity"))
        for name, notes in tracks.items():
            for note in notes:
                step = note.start // musical.step_ticks
                measurement_index = step if musical.evolve else step % musical.steps
                writer.writerow((name, step, measurement_index, batch.bitstrings[measurement_index],
                                 note.channel + 1, note.note, note.start, note.duration, note.velocity))
    path.with_suffix(".circuit.txt").write_text(str(build_circuit(quantum, measure=True).draw("text")) + "\n")
    stats = report["statistics"]
    upper_voice = "pad" if musical.mode == "ambient" else "lead"
    print(f"Saved {path} ({sum(report['note_counts'].values())} notes; bass ch 1, {upper_voice} ch 2).")
    print(f"  {batch.backend}: pitch bits agree {stats['pitch_bit_agreement']:.1%}; "
          f"rhythm bits agree {stats['rhythm_bit_agreement']:.1%}.")
    if preview:
        from preview import write_preview
        write_preview(path.with_suffix(".wav"), tracks, musical)
        print(f"  Audio preview: {path.with_suffix('.wav')}")


def main(argv=None) -> int:
    cli = parser()
    args = cli.parse_args(argv)
    if args.output is None:
        args.output = Path(f"output/quantum-{args.mode}.mid")
    try:
        controls = PRESETS[args.preset].copy()
        controls.update({key: getattr(args, key) for key in controls if getattr(args, key) is not None})
        quantum = QuantumConfig(qubits=args.qubits, **controls)
        musical = SequenceConfig(steps=args.steps, repeats=args.repeats, bpm=args.bpm,
                                 root=args.root, scale=args.scale, swing=args.swing, mode=args.mode,
                                 spice=args.spice, progression=args.progression, evolve=args.evolve)
        validate_shots(args.shots)
        if args.shots < musical.required_shots:
            raise ValueError(f"shots must be at least {musical.required_shots} for this arrangement")
        if args.seed is not None and args.seed < 0:
            raise ValueError("seed must be nonnegative")
        if args.output.suffix.lower() not in (".mid", ".midi"):
            raise ValueError("output must end in .mid or .midi")
        if args.backend != "simulator" and not args.ibm_backend:
            raise ValueError("--ibm-backend is required for IBM execution")
        if args.preview and musical.duration_seconds > 300:
            raise ValueError("Audio previews are limited to five minutes; reduce steps or repeats.")
    except ValueError as exc:
        cli.error(str(exc))

    if args.show_circuit:
        print(build_circuit(quantum, measure=True).draw("text"))
    diagnostics = ideal_diagnostics(quantum)
    print(f"Quantum Music · {musical.mode} · {quantum.qubits} qubits · {musical.bpm:g} BPM · "
          f"{musical.steps} steps × {musical.repeats} repeats")
    print(f"Ideal bass/lead entanglement entropy: {diagnostics['ideal_entanglement_entropy_bits']:.3f} bits")
    try:
        if args.backend in ("simulator", "compare"):
            simulated = sample_simulator(quantum, args.shots, args.seed)
            path = args.output if args.backend == "simulator" else args.output.with_stem(args.output.stem + "_simulator")
            save_result(path, simulated, quantum, musical, args.seed, args.preview, diagnostics)
        if args.backend in ("ibm", "compare"):
            measured = sample_ibm(quantum, args.shots, args.ibm_backend, args.ibm_account,
                                  args.seed, lambda message: print(message, flush=True))
            path = args.output if args.backend == "ibm" else args.output.with_stem(args.output.stem + "_ibm")
            save_result(path, measured, quantum, musical, args.seed, args.preview, diagnostics)
        if args.backend == "compare":
            distance = distribution_distance(simulated, measured)
            comparison = {"empirical_total_variation_distance": distance,
                          "note": "Includes finite-shot noise; not a hardware fidelity estimate.",
                          "ibm_job_id": measured.job_id, "quantum": asdict(quantum)}
            args.output.with_suffix(".comparison.json").write_text(json.dumps(comparison, indent=2) + "\n")
            print(f"Empirical distribution distance: {distance:.4f} (includes sampling noise).")
    except KeyboardInterrupt:
        print("\nInterrupted. A submitted IBM job may still be running; use its printed job ID.", file=sys.stderr)
        return 130
    except (OSError, RuntimeError, ValueError, QiskitError) as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
