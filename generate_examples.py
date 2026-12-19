"""Rebuild the included local examples; never selects the IBM backend."""

from pathlib import Path

from main import main


def generate_examples() -> None:
    root = Path(__file__).resolve().parent
    examples = []
    for preset in ("balanced", "locked", "opposed", "independent"):
        name = "techno" if preset == "balanced" else preset
        examples.append((name, ["--mode", "techno", "--preset", preset,
                               "--steps", "32", "--repeats", "4", "--spice", "0"]))
    for name, mode, bpm, steps, repeats in (
        ("ambient", "ambient", "72", "8", "2"),
        ("ambient-120", "ambient", "120", "8", "2"),
        ("techno-120", "techno", "120", "32", "4"),
    ):
        examples.append((name, ["--mode", mode, "--bpm", bpm, "--steps", steps,
                               "--repeats", repeats, "--spice", "0"]))
    for qubits in (8, 16):
        examples.append((f"spicy-techno-{qubits}q-120", [
            "--mode", "techno", "--bpm", "120", "--qubits", str(qubits),
            "--steps", "16", "--repeats", "8", "--spice", "0.65",
            "--progression", "cycle", "--evolve", "--swing", "0.12",
        ]))
    examples.append(("spicy-ambient-16q-120", [
        "--mode", "ambient", "--bpm", "120", "--qubits", "16",
        "--steps", "8", "--repeats", "2", "--spice", "0.65",
        "--progression", "cycle", "--evolve",
    ]))
    for name, arguments in examples:
        result = main([*arguments, "--arrangement", "classic", "--backend", "simulator", "--seed", "123", "--preview",
                       "--output", str(root / "examples" / f"{name}.mid")])
        if result:
            raise RuntimeError(f"Could not generate {name}.")


if __name__ == "__main__":
    generate_examples()
