# Quantum Interference Music

[Start with the General Intro](https://i-am-the-snail.ch/quantum/?view=intro).
It follows a single IBM result all the way to a bell in Ghost Reef. Then try
a one-qubit circuit, make two waves cancel and see what changes if the chip
takes a reading halfway through.

The studio turns quantum measurements into sound and sculpture. The Python
sequencer writes MIDI and an optional audio preview. A local simulator is
enough to try every musical setting. The browser also plays saved recordings
from real IBM chips without using more quantum time.

[Play a piece](#quantum-wave-studio) · [From bits to notes](#how-a-measurement-becomes-a-note) · [Run the sequencer](#run) · [Controls](#controls) · [Circuit maths](#exactly-how-the-midi-notes-are-made) · [IBM hardware](#optional-ibm-hardware-and-comparison)

## Quantum Wave Studio

Visit [Quantum Wave Studio](https://i-am-the-snail.ch/quantum/) or open
[Ghost Reef](sculptures/ghost-reef.html) or [MIDI Lab](visualizer/dist/index.html) offline.
Both files contain all eight views. Switching views pauses playback and keeps your place.

**[Singing Braid](https://i-am-the-snail.ch/quantum/?view=braid)** turns
16 recordings from IBM Kingston into 3D glass braids. Press **Play both**
to hear two performances in sequence. The second flips crossing 3. Then
try **Mute one path** below the player to hear how a sound can cancel out.
Choose **3D print** for a standing sculpture with a flat base. The
[guide](sculptures/README.md#singing-braid) explains how the beads,
notes and STL files relate to individual readings.

**[Ghost Ink](https://i-am-the-snail.ch/quantum/?view=ink)** hides a drawing
in a swarm of lights. [Open a surprise](https://i-am-the-snail.ch/quantum/?view=ink#drawing-p2)
and press **Reveal**. Turn on sound, then try **Invert** to hear the space
around the drawing. Make a drawing of your own and copy the hidden link.

**Experiments** takes the studio beyond quantum walks. In
[Eraser](https://i-am-the-snail.ch/quantum/?view=eraser&t=16), switch between
Group A and Group B to see a hidden pattern. Light a forest in
[Wildfire](https://i-am-the-snail.ch/quantum/?view=wildfire), then try to undo
the fire in [Rewind](https://i-am-the-snail.ch/quantum/?view=rewind).
All three play from two saved IBM jobs. Turn on Sound or choose
**Explain this moment** to see where the numbers came from.
A third job powers [RSA in miniature](https://i-am-the-snail.ch/quantum/?view=rsa).
Listen to the difference between 15 and 21, inspect a shot and try the
[qubit calculator](https://i-am-the-snail.ch/quantum/?view=rsa#rp-size).
It counts perfect qubits for one published design. The two IBM examples
use shortcuts that depend on knowing the numbers in advance.
See the [experiment guide](sculptures/README.md#experiments) for the data and circuits.

**[Shader Lab](https://i-am-the-snail.ch/quantum/?view=shaders)** turns the
same saved IBM walks into a twisting light tunnel, a cluster of liquid
metal drops and a range of misty mountains. Try [the split view at one second](https://i-am-the-snail.ch/quantum/?view=shaders&scene=bloom&frame=1&split=50).
Drag the divider to see what the measurements add. Turn on Sound for the
duet, or trace a second back to the pairs that shaped it. See the
[shader guide](sculptures/README.md#shader-lab) for controls and data mapping.

**[Entangled Twins](https://i-am-the-snail.ch/quantum/?view=twins)** turns a
10-qubit IBM recording into two singing sculptures. Press Play, then try
Shuffled. Each creature keeps its shape while the gold threads between
them change. Scroll down to trace one thread to the original bits, try
the coin game or see how the IBM results compare with a simulation.
The [experiment guide](sculptures/README.md#entangled-twins) covers replay,
the separate entanglement check and 3D printing.

**Ghost Reef** is a
32-second musical sculpture. Replay any of five saved IBM runs, select a gold
bud to decode the exact shot behind it, or export the finished reef for 3D
printing. The [guide](sculptures/README.md#ghost-reef) explains where the notes
and branches come from. The file works offline and uses no new IBM time.

Click **Play both walks** and follow the gold dots to turn 2. The two routes
meet on one square. Scroll down and switch between **Cancel** and **Line up**
to see why the odds change. **Reef setting** restores the timing used in
the IBM runs. Only the finish was measured.

The [sculpture editor](sculptures/README.md) turns simulated quantum
walks into interactive 3D reliefs. Explore six starting shapes, compare quantum
and classical walks, change the surface and finish, and export STL, PNG or the
raw experiment data. It now includes six studies, two-origin interference,
hollow vessels, growth playback, and a beginner walkthrough with live diagrams.
It runs locally and consumes no IBM allowance.

The [recorded IBM sculpture comparison](sculptures/README.md#the-real-ibm-experiment)
contains five smaller Duet runs on `ibm_kingston` with 8,192 shots each, five
physical qubits and **22 seconds of QPU time total**. Switch between jobs to
grow **alien coral with branching spines**, adjust reach/curl/material, and
regrow compositions. The comparison toggle pairs each coral with its exact
simulation using matched artistic settings. PNG, STL, and reproducible art
recipe exports are included. Open
`sculptures/comparison.html` directly, or visit
<http://127.0.0.1:8771/comparison.html> after starting the viewer.
Replaying saved results or exporting their STLs uses no additional allowance.

```sh
python3 sculptures/serve.py
```

Open <http://127.0.0.1:8771/>. Ready-made STL and JSON examples are in
[`sculptures/examples/`](sculptures/examples/).

## See, hear and understand the result

Open [MIDI Lab](visualizer/dist/index.html) directly or use the switch in Ghost Reef.
The [earlier owner-only site](https://quantum-music-lab-franz.ecks0fa.chatgpt.site)
has its own deployment.

The website in [`visualizer/`](visualizer/README.md) reads the actual MIDI file,
draws its notes, plays a simple synth, and explains the process. Select **Techno**
or **Ambient**, press **Play**, then **click a note**. Its inspector shows the
measured bits, the musical rule, and the final pitch, duration and velocity.
Select **How it works** for the story of the second Techno bass note. Read
the last three bass digits of shot 2 as 4 + 2 + 0. Choice 6 in the pitch table
gives the seventh note of C minor, B♭. Use **Hear it** to play that note alone.

Run the website from this project folder:

```sh
python3 -m http.server 8765 --bind 127.0.0.1 --directory visualizer/dist
```

Open <http://127.0.0.1:8765>. Both examples use the same 16-qubit IBM
recording. Each lasts **16 bars at 120 BPM**. Techno is in C minor and Ambient is in
D dorian. No new QPU job is submitted by the website or by remapping saved data.
Upload any supported `.mid` to see its notes, and its matching new `.json`
report for a measurement trace. Files remain in the browser. A SHA-256 file
match and note-by-note check prevent attaching a report to the wrong MIDI.
A MIDI file alone carries no proof of a quantum source.

### Why the new versions sound different

**Techno** now remembers a two-bar motif. Measured pitch changes in answering
bars vary that motif instead of replacing every note. A bass root anchors each
bar; chord-tone arpeggios, syncopation and restrained end-of-bar fills provide
movement. Sections are **Pulse → Groove → Break → Lift**.

**Ambient** uses two-bar chord anchors, optional one-bar answers, suspended
chords, sevenths/ninths and small movements between chord voicings. Chord tones
enter gently one after another. Sections are **Establish → Develop → Space →
Return**. Eight or more bars enable the four-section form; shorter phrases use
one section. The extra character is composition, not a new quantum effect.

The structured progression holds techno harmony for two bars through scale
degrees **1, 1, 6, 7**. Ambient holds each harmonic area for four bars through
**1, 4, 6, 3**. `--progression static` keeps one tonal center.

```sh
# New simulation: 16 bars, more motif variation, 120 BPM.
python main.py --mode techno --qubits 16 --bpm 120 --steps 32 --repeats 8 \
  --evolve --density 0.65 --variation 0.3 --spice 0.55 --swing 0.12 \
  --seed 123 --preview --output output/structured-techno.mid

# Re-compose recorded results locally, retaining the original IBM job identity.
python main.py --measurements output/ibm-16q-2026-12-11/techno-16q-120.json \
  --mode ambient --root D --scale dorian --bpm 120 --steps 8 --repeats 4 \
  --evolve --density 0.45 --spice 0.8 --preview --output output/structured-ambient.mid
```

`--density` changes optional onsets while preserving rhythmic/harmonic anchors.
`--variation` changes the share of measured pitch substitutions in techno's
answering bars; it does not affect ambient. `--spice` controls fills and chord
extensions. These are deterministic rules, with no additional random generator.
`--evolve` supplies fresh rhythm/expression measurements at each step; a motif
can still recall an earlier pitch measurement. Both source indices appear in
the note trace. `--measurements` uses only the saved samples, rejects circuit
overrides or IBM submission modes, and needs enough saved shots for the length.

The original mapping remains available as `--arrangement classic`. Python callers
using `SequenceConfig` retain the classic default for compatibility; the CLI
defaults to structured. The worked bit-to-note tables below describe **classic
mode**, so they remain reproducible. `generate_examples.py` keeps the classic
reference examples; the visualizer includes the new structured examples.

## How a measurement becomes a note

Click the second bass note in the studio's Techno track. The inspector shows
`110`. The three places are worth 4, 2 and 1. The first two are on, so the
number is 6. Entry 6 in the pitch table for this bar gives B♭2. The first
bass note follows a different rule. It starts on C even if its digits
suggest a different pitch.

That division of labour runs through the project. A quantum circuit sets
the odds of each possible string of digits. A measurement supplies a string.
Python decides which digits to use, how to read them and when to leave a
note alone. A synthesizer plays the resulting MIDI.

![A circuit sets the odds. One shot produces digits. The music rules choose MIDI events. A synthesizer plays them.](docs/diagrams/process.png)

The command line defaults to a local Qiskit simulation. The same musical
rules apply to shots from the simulator and shots from a real chip.

### 1. What changes the odds?

A **qubit** can give a 0 or a 1. A quantum program changes its state before
reading it. For a single qubit in a pure state, picture two arrows, one
for each answer. The arrows are called **amplitudes**. Squaring an arrow’s
length gives the chance of that answer.

Turn one arrow around. Its length stays the same, so the chances stay the
same if the circuit ends here. The next instruction can change that.
It combines the two arrows. Two arrows of equal length pointing the same
way add together. Point them in opposite directions and they cancel.
This is **interference**. Try it in the [interactive example](https://i-am-the-snail.ch/quantum/?view=intro#qi-lab).

In the music circuit, set `--entanglement 0` and `--superposition 1`.
Turning `--interference` from 0 to 1 changes each bit from a certain 0 to a
certain 1. At 0.5 either answer is equally likely. A row of 1,024 shots can
still have more ones than zeros.

![Ideal single-qubit probabilities as the phase changes.](docs/diagrams/interference.png)

The eight-qubit version pairs four bass qubits with four lead or pad qubits.
The circuit can **entangle** each pair, making its joint state impossible
to reproduce by preparing the two sides separately, even with a shared
random plan. The table shows ideal outcomes for one pair. The matching
digits alone don’t prove entanglement. [Entangled Twins](https://i-am-the-snail.ch/quantum/?view=twins)
includes a separate test of its own starting coins.

| Preset | What one paired Bass / Lead switch can land on | What it sounds like |
| --- | --- | --- |
| `locked` | `0 / 0` or `1 / 1` (50/50) | Bass and Lead agree—they trigger and move together. |
| `opposed` | `0 / 1` or `1 / 0` (50/50) | Call-and-response—when one plays, the other rests. |
| `independent` | `0 / 0`, `0 / 1`, `1 / 0`, `1 / 1` (25% each) | Totally unlinked—Bass tells you nothing about Lead. |
| `balanced` *(default)* | Mostly agreeing, with occasional surprises | Tight groove that still breathes. |

This link happens **between Bass and Lead on the same step**, not between step
1 and step 2. Matching bits do not force identical notes—as you will see next,
Bass and Lead read the bits through different note tables.

---

### 2. How one measurement (`10111001`) turns into real notes

The next example uses the eight-qubit **classic** arrangement. One shot
returns eight digits. Take **`10111001`** as an example.

The **left four digits** belong to the lead or pad. The **right four**
belong to the bass. Within each 4-bit chunk, the leftmost bit is an **on/off rhythm
switch** (`1` = play, `0` = rest), and the remaining 3 bits pick **which note**
out of 8 choices:

```text
One quantum shot:      1  011    |    1  001
                       │  └┬┘         │  └┬┘
                       │   │          │   └── Bass pitch choice: 001 → C2
                       │   │          └────── Bass play switch:  1   → PLAY!
                       │   └───────────────── Lead pitch choice: 011 → F4
                       └───────────────────── Lead play switch:  1   → PLAY!
```

**Where do `F4` and `C2` come from?**
Three binary bits can count from 0 to 7 (`000` to `111`). The Python sequencer
simply looks that 3-bit code up in the scale table. Here is the **exact table
for default C minor** (techno mode, no progression):

| 3-bit pitch code | Number | Lead note (Channel 2) | Bass note (Channel 1) | Why Bass looks different |
| --- | --- | --- | --- | --- |
| `000` | 0 | **C4** (MIDI 60) | **C2** (MIDI 36) | Root (C) |
| `001` | 1 | **D4** (MIDI 62) | **C2** (MIDI 36) | Root again (keeps bass grounded!) |
| `010` | 2 | **E♭4** (MIDI 63) | **G2** (MIDI 43) | Fifth (G) |
| `011` | 3 | **F4** (MIDI 65) | **E♭2** (MIDI 39) | Minor third (E♭) |
| `100` | 4 | **G4** (MIDI 67) | **C2** (MIDI 36) | Root again |
| `101` | 5 | **A♭4** (MIDI 68) | **B♭2** (MIDI 46) | Flat seventh (B♭) |
| `110` | 6 | **B♭4** (MIDI 70) | **G2** (MIDI 43) | Fifth again |
| `111` | 7 | **C5** (MIDI 72) | **C3** (MIDI 48) | Octave up (C) |

Notice how Lead walks straight up the C minor scale (`C D E♭ F G A♭ B♭ C`),
while Bass repeats the root (`C`) and fifth (`G`) more often so the bassline
grooves instead of wandering randomly!

Now trace **`10111001`** on step 2 (techno, C minor, 120 BPM, `spice 0`):

![Measurement 10111001 splits into lead 1011 and bass 1001. Each leftmost bit is 1, so both trigger. The lead pitch bits 011 select option 3, which maps to F4, MIDI 65. The bass pitch bits 001 select option 1, which the bass mapping turns into C2, MIDI 36.](docs/diagrams/bits-to-notes.png)

* **Lead** gets `1 | 011` → `1` means play, `011` looks up **F4** (MIDI 65).
* **Bass** gets `1 | 001` → `1` means play, `001` looks up **C2** (MIDI 36).
* At 120 BPM, each 16th-note step is **0.125 s** apart, and a normal note lasts
  80% of a step (**0.1 s**). So both notes start at **0.125 s** and end at
  **0.225 s**.

---

### 3. From one step to an actual song

Each step uses one shot. Try these four in order.

`00000000`, `10111001`, `01001010`, `11000011`.

With C minor, 120 BPM and `--spice 0`, the classic Techno sequence plays as follows.

| Step | Time | Shot (`lead \| bass`) | Bass (Ch 1) | Lead (Ch 2) | What happened |
| --- | --- | --- | --- | --- | --- |
| **1** | 0.000 s | `0000 \| 0000` | **C2** | **C4** | Even though both play switches are `0`, **every 4th step is a fixed downbeat anchor** so the groove never disappears. |
| **2** | 0.125 s | `1011 \| 1001` | **C2** | **F4** | Both play switches are `1` → both voices hit together. |
| **3** | 0.250 s | `0100 \| 1010` | **G2** | *(rest)* | Bass switch is `1` (`010` → G2); Lead switch is `0` → silence. |
| **4** | 0.375 s | `1100 \| 0011` | *(rest)* | **G4** | Bass switch is `0` → silence; Lead switch is `1` (`100` → G4). |

Now feed the **exact same 4 shots** into **Ambient mode** (`--mode ambient`,
C minor, 120 BPM, `spice 0`). Same quantum bits, completely different music
rules:

* Each step is a slow **half-note** (1.0 s at 120 BPM) instead of a fast 16th.
* A `0` play switch means **"keep holding the previous note/chord"** instead of
  silence.
* Lead becomes a **3-note Pad chord** that automatically picks inversions so
  your virtual fingers move as little as possible between chords:

| Step | Time | Shot (`pad \| bass`) | Bass (Ch 1) | Pad chord (Ch 2) | What happened |
| --- | --- | --- | --- | --- | --- |
| **1** | 0.0 s | `0000 \| 0000` | **C3** | **C4–E♭4–G4** (Cm) | Anchor onset starts both voices. |
| **2** | 1.0 s | `1011 \| 1001` | **D3** | **C4–F4–A♭4** (Fm) | Both switches are `1` → smooth move to F minor (`C4` stays put!). |
| **3** | 2.0 s | `0100 \| 1010` | **E♭3** | *(holds Fm)* | Pad switch is `0` → Pad sustains Fm; Bass moves to E♭3. |
| **4** | 3.0 s | `1100 \| 0011` | *(holds E♭3)* | **B♭3–D4–G4** (Gm) | Bass switch is `0` → Bass holds E♭3; Pad glides to G minor. |

**How a short pattern turns into a full track:**
* **Looping vs. Evolving:** With `--steps 8 --repeats 4`, the sequencer
  loops the same eight steps four times. Add `--evolve` to
  use fresh quantum shots on every repeat instead.
* **Adding musical movement:** `--progression cycle` shifts the harmony through
  a 4-bar chord cycle (`C → A♭ → E♭ → B♭` in C minor), and `--spice` adds
  passing notes/pickups (techno) or 7th/9th chord extensions (ambient).
* **Adding more qubits (`--qubits 10` to `16`):** Each voice keeps three pitch bits
  and one rhythm bit. Extra qubit pairs simply add **more switches per
  step**—short vs. long notes (10 qubits), volume accents (12), octave jumps
  (14), and double-hit ratchets or open pad chords (16). See the
  [qubit table below](#what-changes-with-more-qubits).
* **MIDI vs. Audio:** The `.mid` file only stores sheet-music instructions
  ("play F4 on channel 2 at 0.125 s for 0.1 s"). Your DAW or synth provides the
  actual instrument sound; `--preview` renders a quick built-in `.wav` synth so
  you can hear the result immediately.

---

### 4. Tiny plain-English glossary

| Term | Plain-English meaning here |
| --- | --- |
| **Qubit** | A quantum system the chip can control and read as a bit. |
| **Superposition** | A state with nonzero amplitudes for multiple possible answers in the chosen basis. |
| **Interference** | Wave-like reinforcing or canceling of possibilities to tune the odds of `0` vs. `1`. |
| **Entanglement** | A joint state that separate preparations cannot reproduce, even with shared randomness. |
| **Shot** | One complete run of the circuit from start to measurement → produces one step's bitstring. |
| **Bitstring** | The row of `0`s and `1`s returned by one shot (e.g. `10111001`). |
| **MIDI channel** | An instrument lane inside the `.mid` file: channel 1 = Bass, channel 2 = Lead/Pad. |

---

### 5. Which knob should I try first?

| You want to… | Change this | What it changes |
| --- | --- | --- |
| Make it faster or slower | `--bpm 120` | Playback speed. The quantum odds stay identical. |
| Switch from groove to drifting chords | `--mode ambient` | How measured bits become rhythms and harmonies. |
| Add passing notes or richer chords | `--spice 0.65` | Classical embellishment rules. |
| Move through a progression | `--progression cycle` | Uses the mode's harmonic path; structured mode moves more slowly. |
| Hear locked vs. call-and-response voices | `--preset locked` / `--preset opposed` | Entanglement + interference settings linking Bass and Lead. |
| Add note length, accents, octaves, ratchets | `--qubits 12` or `16` | Extra measured switches per step. |
| Supply fresh inputs across the piece | `--evolve` | Uses fresh shots for each step; structured motifs can reuse pitch measurements. |

Start with the [run instructions](#run), then try [120 BPM](#set-the-bpm).
When you want the exact quantum gates and tick math behind the scenes, jump to
[Exactly how the MIDI notes are made](#exactly-how-the-midi-notes-are-made).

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
├── arrangement.py         # Structured motifs, harmony, sections and note provenance
├── midi_output.py         # MIDI tracks, timing, and matching note-offs
├── preview.py             # Simple offline audio rendering
├── generate_examples.py   # Reproduce the included demonstrations
├── package_project.py     # Rebuild dist/quantum-music.zip
├── requirements*.txt      # Base, IBM, test, and pinned dependencies
├── tests/
├── visualizer/            # Static player, piano roll, explainer and traced IBM examples
├── docs/diagrams/          # Beginner diagrams, editable sources, rendering notes
├── examples/              # MIDI, WAV, JSON, circuit diagrams, and note traces
├── .secrets/              # Local IBM credentials, ignored by Git and ZIP export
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
| A zero rhythm bit | Optional onsets rest; fixed groove anchors remain | Hold unless a harmonic anchor starts a chord |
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
smooth. Every fourth ambient step anchors a new onset. Structured mode allows
optional one-bar answers; classic mode allows intervening half-note changes.
Preview WAVs add their own simple timbres;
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

## Classic movement and musical color

This section describes the original mapping. Add `--arrangement classic` to
reproduce it; see the structured rules above for the new default.

```sh
.venv/bin/python main.py --arrangement classic --mode techno --bpm 120 --qubits 16 \
  --steps 16 --repeats 8 --spice 0.65 --progression cycle --evolve \
  --swing 0.12 --seed 123 --preview --output output/spicy-techno.mid
.venv/bin/python main.py --arrangement classic --mode ambient --bpm 120 --qubits 16 \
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
- **`--arrangement classic --spice 0 --progression static`**, without `--evolve`, reproduces the original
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
  musical settings, diagnostics, MIDI SHA-256, and a version-4 visualization
  payload with exact note events, section boundaries and measurement references.
- `.circuit.txt`: the actual circuit, including final measurements.
- `.notes.csv`: one row for every MIDI note, with its source step and measured
  bitstring, MIDI channel/number, start tick, duration, and velocity.
- `.wav` with `--preview`: a simple synthesized rendition of the same notes.
  It is a listening aid, not an emulation of your hardware.

Normally the first `--steps` measurements make one pattern; `--repeats` reuses
those decisions. Harmonic areas and embellishments follow the continuous song
grid, so repeated measurements can still produce musical development.
With `--evolve`, all `steps × repeats` step inputs are considered in order.
Structured motifs can reuse an earlier pitch input; rests and density rules
can suppress notes. Every emitted note records its actual source indices.
The default 1,024 shots also provide a larger sample for diagnostics. Unused
shots are saved in the JSON but do not become extra notes. Outputs with the
same name are replaced.

## Controls

| Option | Meaning |
| --- | --- |
| `--mode techno/ambient` | Musical style; defaults to techno. |
| `--arrangement structured/classic` | Phrase-aware composition (CLI default) or the original mapping. |
| `--density 0…1` | Optional onset density in structured mode; default 0.65. |
| `--variation 0…1` | Techno motif substitutions in answering bars; default 0.3. |
| `--measurements result.json` | Remap saved outcomes locally without a new simulator/QPU sampling run. |
| `--bpm` | Tempo override; defaults to 128 for techno or 72 for ambient. |
| `--spice 0…1` | Density of passing notes/pickups or extended chords; default 0.35. |
| `--progression static/cycle` | Fixed tonic or mode-specific progression; structured defaults to cycle, classic to static. |
| `--evolve` | Use fresh measurement outcomes throughout the arrangement. |
| `--superposition 0…1` | Preparation and recombination angle. Zero leaves all qubits at zero. |
| `--interference 0…1` | Phase from 0 to π, applied before amplitudes recombine. |
| `--entanglement 0…1` | Strength of the controlled rotation between corresponding bass/lead bits. |
| `--qubits 8/10/12/14/16` | Adds measured articulation, accent, octave, and ratchet controls. |
| `--steps N --repeats 4` | Defaults: 32 sixteenths in techno, 8 half notes in ambient; four repetitions. |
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

The quantum stages are shared by both arrangements. The detailed original
note mapping below is for `--arrangement classic`; structured mapping is in
`arrangement.py` and described in the visualizer section above.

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
before the final squaring. Merely applying a phase and measuring
without recombination would miss that effect in this construction.

The simulator builds this final state with Qiskit `Statevector` and samples it
with `sample_memory`. A seed makes that classical sampling reproducible. The
IBM path submits the final measured circuit and uses the returned shot
bitstrings in their supplied order. A histogram shows frequency but loses order, so it
serves only as a diagnostic.

The local engine **classically simulates a coherent quantum circuit** and samples
its Born probabilities. It makes no claim of quantum advantage or a physical
quantum source. Each shot represents a fresh preparation; entanglement is
between voices within one step, not between successive steps. Each pair evolves separately from the other pairs.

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

The C natural minor scale has the seven semitone offsets **[0, 2, 3, 5, 7, 8, 10]**
(so degrees 0–7 span **[0, 2, 3, 5, 7, 8, 10, 12]**).
The techno lead uses those degrees directly. Techno bass first maps the pitch
index through **[0, 0, 4, 2, 0, 6, 4, 7]**, favoring tonic and fifth. Thus eight
measured values do not necessarily give eight different bass notes. The tonic
name adds a semitone offset, and the initial MIDI bases are 36 for techno bass
and 60 for its lead. With progression enabled, its scale-degree offset is added
before the semitone lookup; degrees beyond one octave wrap through the seven
scale tones, and base pitches fold by octaves into MIDI 36–50 (bass) and 60–74
(lead) before any measured octave lift so progressions stay in register.

Ambient uses the measured pitch as a scale degree for bass and pad. Bass chooses
the closest matching pitch in MIDI range 36–51, before any measured octave lift.
The pad builds scale degrees **[d, d+2, d+4]**, optionally adding **d+6** (seventh)
or **d+8** (ninth) when spice selects the step. It tries inversions and octaves
(keeping ninths above the core triad), keeping the unshifted chord within MIDI
48–84 and minimizing voice movement from the previous chord—including across
three- and four-note transitions. Measured octave/open-voicing bits apply
afterward, folding the chord down by octaves if needed so top notes stay at or
below MIDI 88.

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

Each voice gets half the qubits. Every extra **pair** adds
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
and the musical mapping decides which are useful. Try 12 qubits for articulation and
dynamics, then 16 for more active sequences.

An n-qubit statevector has 2ⁿ complex amplitudes. The size column is calculated
using 16 bytes per amplitude, before Python, workspace, diagnostics, and sample
storage overhead. It doubles per qubit, or quadruples per added pair. See the
[Qiskit statevector memory reference](https://qiskit.github.io/qiskit-aer/stubs/qiskit_aer.StatevectorSimulator.html).

The music circuit treats each pair independently. Adding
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
workspace environment. The first physical-hardware run completed successfully
on **11 December 2026**, using **ibm_kingston**, **8 qubits**, and **1,024 shots**.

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
   prompt and saved in the project's ignored `.secrets` folder.

These steps follow IBM's [account setup](https://quantum.cloud.ibm.com/docs/en/guides/cloud-setup),
[instance setup](https://quantum.cloud.ibm.com/docs/en/guides/instances), and
[credential setup](https://quantum.cloud.ibm.com/docs/en/guides/save-credentials).

From the project directory, save a dedicated account configuration once:

```sh
.venv/bin/python -c "
from getpass import getpass
import os
from pathlib import Path
from qiskit_ibm_runtime import QiskitRuntimeService
os.umask(0o077)
credentials = Path('.secrets/qiskit-ibm.json').resolve()
credentials.parent.mkdir(mode=0o700, exist_ok=True)
credentials.parent.chmod(0o700)
QiskitRuntimeService.save_account(
    name='quantum-music-open',
    token=getpass('IBM API key: '),
    instance=input('Open Plan instance CRN: ').strip(),
    filename=str(credentials),
    set_as_default=True,
)
credentials.chmod(0o600)
"
```

Use the CRN of your Open Plan instance to bind this configuration to that
instance. The sequencer automatically reads `.secrets/qiskit-ibm.json` inside
the project. `.secrets/` is ignored by Git and excluded from the project ZIP;
the setup above restricts the folder and file to your local user. This command
does not replace an account already named `quantum-music-open` in that file.
When the project credential file does not exist, the sequencer uses Qiskit's
standard account store. `--ibm-account NAME` selects a saved account by name.

List available operational QPUs; this only queries the service and submits no job:

```sh
.venv/bin/python - <<'PY'
from quantum_engine import connect_ibm
service = connect_ibm('quantum-music-open')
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

Hardware support is provided as an optional adapter. The installed IBM Sampler
and transpiler have automated tests against a local simulator with the account
service replaced by a test double. The first authenticated QPU run also verified
submission, measurement retrieval, MIDI export, and audio rendering end to end.
That run produced a 175-note techno arrangement at 120 BPM; the same measurements
also drive an ambient version without another QPU submission. Local results
live in `output/ibm-2026-12-11/`, which is not included in Git or the ZIP.

## Verify

```sh
python -m unittest discover -s tests -v
node --test visualizer/tests.mjs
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
documentation, tests, requirements, examples, and the static visualizer. It excludes `.venv`,
temporary caches, personal `output` files, credentials, and `dist` itself.

Implementation references:
[Qiskit Statevector](https://quantum.cloud.ibm.com/docs/en/api/qiskit/qiskit.quantum_info.Statevector)
and [Mido MIDI files](https://mido.readthedocs.io/en/stable/files/midi.html).
