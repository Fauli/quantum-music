# Quantum Interference Music

A working Python/Qiskit sequencer with **techno and ambient modes**. The default
is techno: an **8-step pattern, 8 simulated qubits, two MIDI voices, C minor,
128 BPM**, with a little musical embellishment (`--spice 0.35`).
Generate a MIDI file for your DAW and an optional audio preview without connecting
a synthesizer. No IBM account is needed for simulation.

## ELI: I'm no quantum scientist 🎹

**We use a quantum circuit to shape the chances of musical decisions, measure
one set of decisions at a time, then turn those decisions into notes.**
The circuit does not know what C minor or techno means. Our musical rules give
its results that meaning.

![Four stages: shape possibilities with a quantum circuit, measure a string of bits, turn the bits into notes using musical rules, and play the MIDI through an instrument.](docs/diagrams/process.png)

By default, your computer **simulates** the quantum circuit using Qiskit.
Choosing IBM hardware runs the circuit on physical qubits instead. The same
musical rules turn either source's results into MIDI.

### 1. What is the quantum part actually doing?

A normal **bit** is a 0 or a 1. A **qubit** also gives us a 0 or a 1 when we
measure it, but before that its state can contain a combination of possibilities
called **superposition**. Those possibilities have *amplitudes*: mathematical
weights with both size and phase. Phase describes how they line up when combined.

A **gate** is an operation that changes this state. A **circuit** is a sequence
of gates. In our circuit, gates prepare the possibilities, connect pairs of
qubits, change their phases, and recombine their amplitudes. We measure only
after all of that. Keeping the state **coherent** means preserving the phase
relationships that allow this interference.

Think of overlapping ripples: they can reinforce or cancel. That is an analogy
for **interference** between amplitudes, which changes the chances of the final
results. These are mathematical amplitudes, not sound waves coming out of your
speakers. IBM's [introduction to superposition and phase](https://quantum.cloud.ibm.com/learning/en/modules/quantum-mechanics/superposition-with-qiskit)
explains this distinction in more depth.

Here is a real, deliberately simple case from **our circuit**. Turn entanglement
off and set superposition to 1. Changing only interference gives these chances
for **each measured bit**:

![With superposition 1 and entanglement 0, interference 0 makes the measured bit always 0; interference 0.5 gives 0 and 1 equal chances; interference 1 makes the bit always 1. These are ideal probabilities.](docs/diagrams/interference.png)

The middle setting means 50/50 **over many runs**, not an alternating sequence
of 0, 1, 0, 1. These are ideal simulator probabilities; physical hardware can
introduce errors. With entanglement switched on, interference can also change
how the two voices' decisions relate to each other.

### 2. What does entanglement do for the music?

We pair each bass qubit with an upper-voice qubit. An **entangled** pair has a
shared quantum state that cannot be described as two separate qubit states.
Our gates let us shape their joint measurement results.

For one corresponding pair of bits, these presets give:

| Preset | Possible measured pairs, written bass / upper voice | Musical idea |
| --- | --- | --- |
| `locked` | `0 / 0` or `1 / 1`, equally likely | The paired decisions agree. |
| `opposed` | `0 / 1` or `1 / 0`, equally likely | The paired decisions oppose each other. |
| `independent` | All four combinations, equally likely | Neither decision predicts its partner. |

This relationship happens **within one step**, rather than between successive
steps. Matching bits need not mean identical pitches:
bass and lead have different musical mappings. These outcomes illustrate the
presets; matching bits alone would not prove entanglement.

### 3. How do eight zeros and ones turn into actual notes?

One **shot** means preparing the circuit and measuring it once. With 8 qubits,
that gives eight bits: four for bass and four for the upper voice. In each group,
three bits choose a pitch option and one helps decide whether a note starts.
Qiskit prints the upper voice on the left and bass on the right.

Three bits can label eight options using **binary** counting:
`000 = 0`, `001 = 1`, `010 = 2`, `011 = 3`, through to `111 = 7`.
That number selects an entry in a list of musical choices.

Follow this example result, **`10111001`**, through the musical rules:

![Measurement 10111001 splits into lead 1011 and bass 1001. Each leftmost bit is 1, so both trigger. The lead pitch bits 011 select option 3, which maps to F4, MIDI 65. The bass pitch bits 001 select option 1, which the bass mapping turns into C2, MIDI 36.](docs/diagrams/bits-to-notes.png)

For this example we use **techno, C minor, 120 BPM, no swing, and spice 0**,
on the second step. Both notes start **0.125 seconds** into the pattern and
last **0.1 seconds**. In the diagram, pitch options are numbered from zero.
The bass mapping favors the root and fifth of the scale (C and G in C minor);
the lead uses the scale directly. That is why their option numbers map differently.

A shot supplies decisions for a step; it does not always produce exactly one
note. A step can contain rests, bass plus lead, or an ambient chord. We repeat
this process to build a pattern. Normally repetitions reuse its measured
decisions; `--evolve` uses fresh measured outcomes on each repetition. Each
fresh shot starts from a newly prepared state.

The **MIDI file** says “play this note, on this channel, at this time, for this
long, this strongly.” Your synthesizer or **DAW** (music production software)
supplies the sound. The optional WAV preview supplies a simple sound so you
can listen immediately. Think of a MIDI **channel** as an instrument lane:
channel 1 carries bass, channel 2 carries lead or pad.

### 4. Which knob should I try first?

| You want to… | Change this | What it changes |
| --- | --- | --- |
| Make it faster or slower | `--bpm 120` | Playback speed. The quantum chances stay the same. |
| Switch from groove to drifting chords | `--mode ambient` | How measured decisions become rhythms and harmonies. |
| Add passing notes or richer chords | `--spice 0.65` | Musical embellishment rules. |
| Hear related versus opposing decisions | `--preset locked` / `--preset opposed` | The circuit settings that shape the relationship between voices. |
| Add expression | `--qubits 12` | Extra measured bits for note length and accents. |
| Keep getting fresh decisions | `--evolve` | Uses new measurement outcomes instead of looping the first set. |

**More qubits mean more decision fields**, not automatically better music.
We keep three pitch bits per voice; extra pairs add duration (10 qubits),
accents (12), octaves (14), and double attacks or open pad voicings (16).
The [qubit table below](#what-changes-with-more-qubits) shows the full mapping.

Start with the [run instructions](#run), then try [120 BPM](#set-the-bpm).
The [technical walkthrough](#exactly-how-the-midi-notes-are-made) below shows
the exact gate operations and calculations, including this same note example.

## Project files

The complete project lives in the `quantum-music` directory. Source, tests,
example MIDI/audio, and dependency files are included in the repository.
The packaging command creates a shareable ZIP inside the same project:

```text
quantum-music/
├── README.md              # This explanation and operating instructions
├── main.py                # CLI, settings, reports, and note trace export
├── quantum_engine.py      # Coherent circuits and simulator/IBM measurements
├── sequencer.py           # Musical interpretation of measured bits
├── midi_output.py         # MIDI tracks, timing, and matching note-offs
├── preview.py             # Simple offline audio rendering
├── generate_examples.py   # Reproduce the included demonstrations
├── package_project.py     # Rebuild dist/quantum-music.zip
├── requirements*.txt      # Base, IBM, test, and pinned dependencies
├── tests/
├── docs/diagrams/          # Beginner diagrams, editable sources, rendering notes
├── examples/              # MIDI, WAV, JSON, circuit diagrams, and note traces
├── output/                # Your generated pieces (created when needed)
└── dist/quantum-music.zip  # Shareable project, excluding the local environment
```

## Run

Use Python 3.12 or newer in a virtual environment:

```sh
git clone https://github.com/Fauli/quantum-music.git
cd quantum-music
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python main.py --seed 123 --preview
```

If you use `uv`, the equivalent setup is `uv venv --python 3.12` followed by
`uv pip install -r requirements.txt`. After setup, you can also run
`.venv/bin/python main.py --seed 123 --preview` without activating the environment.
The `requirements.lock.txt` and `requirements-ibm.lock.txt` files pin the exact
versions used here; install those instead for the tested dependency versions.

## Choose a mode

```sh
python main.py --mode techno --seed 123 --preview
python main.py --mode ambient --seed 123 --preview
```

| | Techno | Ambient |
| --- | --- | --- |
| Default tempo | 128 BPM | 72 BPM |
| One measured step | A sixteenth note | A half note (two beats) |
| Bass | Short, accented groove | Soft, sustained scale tones |
| Upper voice | Monophonic arpeggio with optional passing notes | Three- or four-note diatonic pad chords with smooth inversions |
| A zero rhythm bit | Rest off the fixed downbeat | Hold until the next chord/note onset |
| Audio preview | Fast attack, bright plucked tones | Slow attack, softer tones, light stereo echoes |
| Default file | `output/quantum-techno.mid` | `output/quantum-ambient.mid` |

Both modes use the same quantum engine and controls. With the same seed and
circuit settings, they map the same measurements differently. `--bpm`,
`--scale`, `--root`, and the quantum controls remain adjustable. For example:

```sh
python main.py --mode ambient --bpm 80 --scale dorian --preset locked \
  --steps 8 --repeats 1 --seed 123 --preview --output output/ambient.mid
```

Mode selects musical timing and voicing; `--preset` selects circuit settings.
Ambient is longer for a given step count, and its pad track needs up to four
voices of polyphony (three with `--spice 0`). Inversions may evolve across pattern repetitions to keep changes
smooth. Every fourth ambient step anchors a new onset; measured rhythm bits
control the intervening changes. Preview WAVs add their own simple timbres;
MIDI files use whichever patches you choose in your DAW.

## Set the BPM

Use `--bpm` in either mode (20–300 BPM, including fractional values):

```sh
.venv/bin/python main.py --mode ambient --bpm 120 --steps 8 --repeats 2 \
  --spice 0 --seed 123 --preview --output output/ambient-120.mid
.venv/bin/python main.py --mode techno --bpm 120 --steps 32 --repeats 4 \
  --spice 0 --seed 123 --preview --output output/techno-120.mid
```

Ready-made 120 BPM MIDI files and WAV previews are in `examples/ambient-120.*`
and `examples/techno-120.*`. BPM changes the exported tempo and preview speed;
it does not change the quantum circuit or measurement probabilities. With the
same seed and circuit controls, it preserves the measured pattern. You can
also change the tempo of an imported hardware-generated MIDI file in your DAW
without submitting another quantum job.

## Add movement and musical color

```sh
.venv/bin/python main.py --mode techno --bpm 120 --qubits 16 \
  --steps 16 --repeats 8 --spice 0.65 --progression cycle --evolve \
  --swing 0.12 --seed 123 --preview --output output/spicy-techno.mid
.venv/bin/python main.py --mode ambient --bpm 120 --qubits 16 \
  --steps 8 --repeats 2 --spice 0.65 --progression cycle --evolve \
  --seed 123 --preview --output output/spicy-ambient.mid
```

- **`--spice 0…1`** controls embellishment density. The default is 0.35.
  Techno adds occasional softer pickups near a bar's end and a scale-neighbor
  passing note on selected lead steps. Ambient adds a diatonic seventh or ninth
  to selected pad chords. Bass stays monophonic; the pad stays within four voices.
- **`--progression cycle`** moves through scale-degree offsets **0, 5, 2, 6**:
  tonic, sixth, third, seventh. In C minor these harmonic areas are C, A♭, E♭,
  and B♭. Measured pitch choices are interpreted relative to that degree, always
  inside the chosen scale. Techno changes area every 16 steps (one bar); ambient
  every 4 steps (two bars). The default `static` keeps the tonic area.
- **`--evolve`** uses the next measured outcomes on each repetition instead of
  replaying the first pattern. It needs at least `steps × repeats` shots.
  The quantum circuit is unchanged; every step still uses a fresh circuit
  preparation/measurement, and there is no entanglement between steps.
- **`--spice 0 --progression static`**, without `--evolve`, reproduces the original
  simpler musical mapping. The extra-qubit articulation controls still work.

These are explicitly **classical arrangement rules driven by quantum
measurements**, not additional quantum effects. There is no second random
generator hidden in the musical mapping. The embellishment selector is
`rank = ((value & 7) × 5 + (step % 16) × 3 + channel × 7) % 16`; a step is
selected when `rank < spice × 16`. This is a deterministic density control,
not a promise that exactly that percentage of notes changes. MIDI channel
indices in this formula are 0 for bass and 1 for lead/pad.

Listen to `examples/spicy-techno-8q-120.wav`,
`examples/spicy-techno-16q-120.wav`, and `examples/spicy-ambient-16q-120.wav`.
Each has a matching MIDI file and measurement/note traces. The earlier demos
retain their original simpler notes and now explicitly record `spice: 0`.

## What is saved

Each run saves:

- `.mid`: a type 1 MIDI file with tempo, bass, and lead/pad tracks.
- `.json`: circuit settings, package versions, ordered measurements, counts,
  musical settings, and diagnostic statistics.
- `.circuit.txt`: the actual circuit, including final measurements.
- `.notes.csv`: one row for every MIDI note, with its source step and measured
  bitstring, MIDI channel/number, start tick, duration, and velocity.
- `.wav` with `--preview`: a simple synthesized rendition of the same notes.
  It is a listening aid, not an emulation of your hardware.

Normally the first `--steps` measurements make one pattern; `--repeats` reuses
those decisions. Harmonic areas and embellishments follow the continuous song
grid, so repeated measurements can still produce musical development.
With `--evolve`, all `steps × repeats` decisions are used once in order.
The default 1,024 shots also provide a larger sample for diagnostics. Unused
shots are saved in the JSON but do not become extra notes. Outputs with the
same name are replaced.

## Controls

| Option | Meaning |
| --- | --- |
| `--mode techno/ambient` | Musical style; defaults to techno. |
| `--bpm` | Tempo override; defaults to 128 for techno or 72 for ambient. |
| `--spice 0…1` | Density of passing notes/pickups or extended chords; default 0.35. |
| `--progression static/cycle` | Fixed tonic area or the 1–6–3–7 scale-degree cycle. |
| `--evolve` | Use fresh measurement outcomes throughout the arrangement. |
| `--superposition 0…1` | Preparation and recombination angle. Zero leaves all qubits at zero. |
| `--interference 0…1` | Phase from 0 to π, applied before amplitudes recombine. |
| `--entanglement 0…1` | Strength of the controlled rotation between corresponding bass/lead bits. |
| `--qubits 8/10/12/14/16` | Adds measured articulation, accent, octave, and ratchet controls. |
| `--steps 8 --repeats 4` | Pattern length and repetitions; steps are sixteenths in techno, half notes in ambient. |
| `--shots 1024` | At least steps, or steps × repeats with `--evolve`. |
| `--root C --scale minor` | Tonic and scale: minor, dorian, or phrygian. Quote sharp roots such as `"C#"`. |
| `--swing 0…0.45` | Delays alternating steps by this fraction of a step; defaults to zero in both modes. |
| `--seed 123` | Repeatable local samples with the same installed versions. |
| `--show-circuit` | Prints the circuit as well as saving it. |

## Hear the correlations

```sh
python main.py --preset locked --steps 32 --seed 123 --preview --output output/locked.mid
python main.py --preset opposed --steps 32 --seed 123 --preview --output output/opposed.mid
python main.py --preset independent --steps 32 --seed 123 --preview --output output/independent.mid
```

`locked` produces identical measured bass/lead registers. `opposed` produces
bitwise complements. Their individual voice distributions are the same; their
joint distributions differ. `independent` gives both voices uniform, independent
outcomes. `balanced` is the default intermediate circuit preset. The old
`--preset techno` remains an alias for it. Any explicit quantum control overrides
its preset value. All circuit presets work in either musical mode.

Pitch mappings differ between bass and lead, so matching bits mean related
musical decisions, not necessarily unison notes. At maximum entanglement,
phase chiefly changes the relationship between voices. At zero entanglement,
phase changes each voice's individual note probabilities.

## Exactly how the MIDI notes are made

```text
Quantum settings → coherent Qiskit circuit → joint measured bitstrings
                 → pitch/rhythm/articulation decisions for both voices
                 → scale, style, progression, and embellishment rules
                 → note number + onset + duration + velocity + channel
                 → MIDI note_on/note_off messages → DAW or synthesizer
```

### 1. Construct and evolve a quantum circuit

Each corresponding pair of bass/lead qubits starts at |00⟩. With
θ = π × superposition / 2, φ = π × interference, and e = entanglement:

1. Prepare the bass with Ry(θ) and the lead with Ry(θ × (1 − e)).
2. Apply controlled-Ry(π × e) from bass to lead.
3. Apply Rz(φ) to bass and Rz(φ × (1 − e)) to lead.
4. Apply Ry(−θ) to both qubits to recombine amplitudes.
5. Measure all qubits once, at the end.

There are no intermediate measurements or random gates. With e = 0, each
qubit has P(1) = sin²(θ) × sin²(φ/2). At full preparation, changing phase from
0 to π takes it from certain zero to certain one. With e = 1 and θ = π/2,
each pair is maximally entangled: phase zero gives matching bits and phase π
gives opposite bits after recombination. These properties are tested exactly.

### 2. Measure the final state

For each possible bitstring x, the circuit has a complex amplitude a(x).
Its measurement probability is **P(x) = |a(x)|²**. Phase gates change relative
phases; the final rotations recombine amplitudes, which can reinforce or cancel
before we take these squared magnitudes. Merely applying a phase and measuring
without recombination would miss that effect in this construction.

The simulator builds this final state with Qiskit `Statevector` and samples it
with `sample_memory`. A seed makes that classical sampling reproducible. The
IBM path submits the final measured circuit and uses the returned shot
bitstrings in their supplied order. We never expand an unordered histogram into
an invented melody order. Counts are only for diagnostics.

The local engine **classically simulates a coherent quantum circuit** and samples
its Born probabilities. It makes no claim of quantum advantage or a physical
quantum source. Each shot represents a fresh preparation; entanglement is
between voices within one step, not between successive steps. The full circuit
is a product of entangled pairs, not a globally entangled many-qubit state.

The reported entropy is calculated from the **ideal** state across the bass/lead
partition. Bit agreement is a classical measurement statistic, not an
entanglement witness. An entangled state can yield uncorrelated outcomes in a
particular measurement basis.

### 3. Decode both voices from the same measurement

Qiskit displays strings as `lead | bass` (`lead` drives the ambient pad), with the least significant bit on the
right within each register. The bits map into music as follows:

| Bits per voice | Role |
| --- | --- |
| 0–2 | Techno: scale lead and root/fifth-focused bass. Ambient: scale bass and diatonic triad roots. |
| 3 | Techno: offbeat on/off. Ambient: change/hold. Every fourth step anchors an onset in both modes. |
| 4 (10+ qubits) | Shorter articulation. |
| 5 (12+ qubits) | Velocity accent. |
| 6 (14+ qubits) | Octave lift. |
| 7 (16 qubits) | Techno: two attacks within a step. Ambient: lift the top chord tone an octave for an open voicing. |

For 8 qubits, bits 0–3 belong to bass and bits 4–7 to the upper voice. For 16,
bits 0–7 belong to bass and bits 8–15 to the upper voice. Within each register,
`value & 7` reads pitch index 0–7, and `value & 8` reads the rhythm bit.

The C natural minor scale is the semitone list **[0, 2, 3, 5, 7, 8, 10, 12]**.
The techno lead directly selects that list. Techno bass first maps the pitch
index through **[0, 0, 4, 2, 0, 6, 4, 7]**, favoring tonic and fifth. Thus eight
measured values do not necessarily give eight different bass notes. The tonic
name adds a semitone offset, and the initial MIDI bases are 36 for techno bass
and 60 for its lead. With progression enabled, its scale-degree offset is added
before the semitone lookup. Degrees beyond one octave wrap through the seven
scale tones with the appropriate octave change.

Ambient uses the measured pitch as a scale degree for bass and pad. Bass chooses
the closest matching pitch in MIDI range 36–59, before any measured octave lift.
The pad builds scale degrees **[d, d+2, d+4]**, optionally adding **d+6** (seventh)
or **d+8** (ninth) when spice selects the step. It tries inversions and octaves,
keeping the unshifted chord within MIDI 48–84 and minimizing movement of matched
voices from the previous chord. Measured octave/open-voicing bits apply afterward.

### 4. Set onset, duration, and velocity

- MIDI resolution is **480 ticks per quarter-note beat**.
- Techno steps are **120 ticks**. Ambient steps are **960 ticks**.
- Every fourth step has an anchor onset. Other steps depend on the measured
  rhythm bit. Techno spice can add quieter pickups on the last two steps of a
  bar. A selected lead step before a beat can split into a main note and a
  neighboring scale tone; measured bit 0 selects the passing note's direction.
- Techno notes normally occupy 80% of their step; articulation bit 4 shortens
  that to 50%. Ratchets divide the available space between two attacks. The
  available time shrinks on delayed swing steps so notes do not overrun the next.
- Ambient notes normally last 96% of the time until the next onset, or 60% when
  bit 4 is set. A zero trigger therefore holds the prior harmony instead of
  generating another attack. Notes end before the next chord, including common
  pitches, to prevent an old note-off from cutting off a newly started note.
- Techno base velocity is 100 on anchor steps and 82 elsewhere, with the lead
  8 lower. Bit 5 adds 16. Spice softens selected notes and pickups. Ambient
  base velocities are 64 for bass and 52 for pad; bit 5 adds 8.

The mode, scale, tempo, anchors, chord inversions, progression, spice, and swing
are classical composition rules. The measured bitstrings supply their varying
inputs. With unusual pattern lengths, anchors and swing stay aligned to the
continuous musical grid.

### 5. Write paired MIDI messages

Each note becomes a `note_on` at its start tick and a matching `note_off` after
its duration. The writer sorts these events and converts absolute ticks to the
delta times MIDI files require. Note-offs precede new note-ons at equal times.
The file has a tempo track and two synchronous instrument tracks: channel 1
for bass, channel 2 for lead/pad. The tempo message is approximately
**60,000,000 / BPM microseconds per beat**, rounded to an integer. A MIDI file
contains instructions, not sound; the separate WAV renderer supplies preview
tones, while your DAW/synthesizer supplies its own sounds.

### A fully worked 8-qubit example

Take measurement **`10111001`**, at step **1** (the second step), in techno mode,
C minor, 120 BPM, no swing, `spice=0`, `progression=static`:

| Operation | Bass | Lead |
| --- | --- | --- |
| Split measurement as `lead \| bass` | `1001` = 9 | `1011` = 11 |
| Pitch bits: `value & 7` | 1 | 3 |
| Rhythm bit: `value & 8` | On | On |
| Scale degree after voice mapping | 0 | 3 |
| Semitone offset in C minor | 0 | 5 |
| MIDI note | 36 + 0 = **36 (C2)** | 60 + 5 = **65 (F4)** |
| MIDI channel | 1 | 2 |
| Velocity | 82 | 74 |
| Onset | 120 ticks = 0.125 s | 120 ticks = 0.125 s |
| Duration | 96 ticks = 0.1 s | 96 ticks = 0.1 s |
| Note-off | Tick 216 | Tick 216 |

The test suite verifies these exact numbers. MIDI numbers are authoritative;
some DAWs display octave names with a different numbering convention.
The `.notes.csv` file lets you follow the same calculation for a real export.
Its steps and measurement indices start at zero; its MIDI channels start at one.
For held ambient notes, the row identifies the measurement that started the
note; the next onset also determines how long it is held.

## What changes with more qubits?

We divide the total equally between the two voices. Every extra **pair** adds
one measured musical control per voice:

| Total qubits | Bits per voice | Possible joint bitstrings | Additional musical control | Raw statevector size |
| --- | --- | --- | --- | --- |
| 8 | 4 | 256 | Pitch and rhythm | 4 KiB |
| 10 | 5 | 1,024 | Short/long articulation | 16 KiB |
| 12 | 6 | 4,096 | Velocity accents | 64 KiB |
| 14 | 7 | 16,384 | Octave lifts | 256 KiB |
| 16 | 8 | 65,536 | Techno double attacks; ambient pad open voicings | 1 MiB |

These are possible strings, not a claim that every setting gives each one a
nonzero or equal probability. Interference can suppress many outcomes entirely.

The final ambient bass bit is currently unused; its paired pad bit opens the
voicing. More qubits do **not** mean 65,536 pitches or better composition by
themselves. They give a larger set of joint pitch/rhythm/expression decisions,
and the musical mapping decides which are useful. I suggest 12 qubits for
articulation and dynamics, then 16 for more active sequences.

An n-qubit statevector has 2ⁿ complex amplitudes. The size column is calculated
using 16 bytes per amplitude, before Python, workspace, diagnostics, and sample
storage overhead. It doubles per qubit, or quadruples per added pair. See the
[Qiskit statevector memory reference](https://qiskit.github.io/qiskit-aer/stubs/qiskit_aer.StatevectorSimulator.html).

Our current circuit remains a **product of independent entangled pairs**. Adding
qubits adds more such pairs; it does not create global entanglement among every
note attribute. A specialized simulator could exploit that structure; this
implementation uses a full Qiskit statevector for clarity and circuit inspection.
Supported sizes are deliberately capped at 16. A fixed seed is reproducible for
the same configuration; changing qubit count can change the sampled melody.
With 1,024 shots and 65,536 possible strings, histograms are sparse, so raw
histogram distance is especially weak as a hardware-quality measure.

On a QPU, extra qubits also mean more physical operations and exposure to errors.
The hardware compiler handles connectivity. More qubits alone does not ensure
more useful correlations or more musical results.

## Use your Virus TI2 or Minilogue

Import the `.mid` into your DAW. Route **Quantum Bass to MIDI channel 1** and
**Quantum Lead (or Quantum Pad in ambient mode) to MIDI channel 2**, assigning each track to the desired MIDI
output or instrument. If an instrument listens on another channel, remap that
track in the DAW. Choose your own patches. The file contains note events, tempo,
and track metadata; it sends no program changes or SysEx. A dedicated live MIDI
transport is not included yet.

## Optional IBM hardware and comparison

The core adapter is already implemented: it compiles the circuit for a selected
QPU, submits it through IBM's client-side Sampler in job mode, and maps the
returned measurements into local MIDI. Both musical modes and any supported
BPM work with it. Qiskit 2.6.1 and qiskit-ibm-runtime 0.51.0 are installed in the
workspace environment. An authenticated physical-hardware run remains to be
verified.

For the first 8-qubit, 1,024-shot experiment, start with the **Open Plan**. As
checked on 27 October 2026, IBM documents up to **10 minutes of QPU usage per
rolling 28 days**, with Open instances available in **us-east**. This allowance
is quantum compute usage, not the duration of the song. See
[IBM's plan details](https://quantum.cloud.ibm.com/docs/en/guides/plans-overview).

1. Sign in to [IBM Quantum Platform](https://quantum.cloud.ibm.com/), completing
   the IBM Cloud account setup if needed.
2. Select `us-east` and create an Open Plan instance under **Instances**. Copy
   its CRN (instance identifier).
3. Create an API key from the platform dashboard. Save the key locally with
   Qiskit using the command below. The key is entered at a hidden terminal
   prompt, not placed in the command or project files.

These steps follow IBM's [account setup](https://quantum.cloud.ibm.com/docs/en/guides/cloud-setup),
[instance setup](https://quantum.cloud.ibm.com/docs/en/guides/instances), and
[credential setup](https://quantum.cloud.ibm.com/docs/en/guides/save-credentials).

From the project directory, save a dedicated account configuration once:

```sh
.venv/bin/python -c "
from getpass import getpass
from qiskit_ibm_runtime import QiskitRuntimeService
QiskitRuntimeService.save_account(
    name='quantum-music-open',
    token=getpass('IBM API key: '),
    instance=input('Open Plan instance CRN: ').strip(),
)
"
```

Use the CRN of your Open Plan instance to bind this configuration to that
instance. Qiskit saves the credentials in its own local account store. This
command does not replace a configuration already named `quantum-music-open`.
If you already saved a named account, use that name instead in the next commands.

List available operational QPUs; this only queries the service and submits no job:

```sh
.venv/bin/python - <<'PY'
from qiskit_ibm_runtime import QiskitRuntimeService
service = QiskitRuntimeService(name='quantum-music-open')
for backend in service.backends(operational=True, simulator=False, min_num_qubits=8):
    print(backend.name, backend.num_qubits, 'qubits')
PY
```

Choose a name from that list and replace `YOUR_BACKEND` below. On another
computer, first install `requirements-ibm.txt` into its virtual environment.

```sh
.venv/bin/python main.py --backend ibm --ibm-account quantum-music-open \
  --ibm-backend YOUR_BACKEND --qubits 8 --shots 1024 \
  --mode ambient --bpm 120 --steps 8 --repeats 2 --seed 123 \
  --preview --output output/hardware-120.mid
.venv/bin/python main.py --backend compare --ibm-account quantum-music-open \
  --ibm-backend YOUR_BACKEND --qubits 8 --shots 1024 \
  --mode techno --bpm 120 --steps 32 --seed 123 \
  --preview --output output/comparison-120.mid
```

These commands submit one hardware job and wait for its result. They consume
your account's QPU allowance and may queue. The CLI prints the job ID immediately
after submission. Interrupting the CLI does not cancel the remote job. There is
currently no CLI command to resume fetching an interrupted job; its results
remain accessible through IBM. Use `--ibm-account NAME` for a named saved account.

The adapter uses IBM's
[client-side Sampler](https://quantum.cloud.ibm.com/docs/en/guides/get-started-with-sampler)
and transpiles the measured circuit to the selected backend's instruction set.
It uses job mode, which fits Open Plan access; it does not require sessions.
The seed controls transpilation, not physical measurement outcomes. No account
is opened and no job is submitted in simulator mode.

Comparison writes `_simulator.mid` and `_ibm.mid` from the same logical circuit
and identical musical mappings, plus a `.comparison.json` histogram distance.
The simulator result is saved before waiting for IBM. Different finite samples
already differ without hardware noise; this distance is not hardware fidelity,
and an audible difference alone cannot establish a quantum effect.

Hardware support is provided as an optional adapter. No real IBM QPU job was
submitted during development. The installed IBM Sampler and transpiler are
tested against a local simulator with the account service replaced by a test
double; authentication, queues, and physical hardware remain unverified.

## Verify

```sh
python -m unittest discover -s tests -v
```

Tests cover analytic interference probabilities, entanglement and phase
correlations, coherent evolution, bit order, reproducibility, all qubit counts,
MIDI timing/channels/note-offs in both modes, ambient chords and voice leading,
mode defaults/overrides, audio output, and CLI validation.
They also verify the worked note example, fresh-shot evolution, additional
qubit controls, progression, passing notes, extended chords, and valid note
lifetimes/polyphony for every supported qubit count and scale.
Install `requirements-test.txt` to also run the optional IBM adapter tests
locally. Without those dependencies, only those tests are skipped.

Regenerate demonstrations and the ZIP from the project directory:

```sh
.venv/bin/python generate_examples.py
.venv/bin/python package_project.py
```

The bundle is written to `dist/quantum-music.zip`. It includes source,
documentation, tests, requirements, and examples. It excludes `.venv`,
temporary caches, personal `output` files, credentials, and `dist` itself.

Implementation references:
[Qiskit Statevector](https://quantum.cloud.ibm.com/docs/en/api/qiskit/qiskit.quantum_info.Statevector)
and [Mido MIDI files](https://mido.readthedocs.io/en/stable/files/midi.html).
