# Quantum Wave Studio

Start with [General Intro](https://i-am-the-snail.ch/quantum/?view=intro) or
open [the offline player](ghost-reef.html) and choose **General Intro**.
Every replay works from a saved recording or a local calculation.
The player never submits a job to IBM.

## General Intro

Try shot 8 from IBM 3. Its five digits say that a walker starting on row 4
reached row 7 in three turns, with its last step down. That contradiction
triggers a bell. The guide explains what the digits mean, then lets you
try a smaller experiment with a single qubit.

1. Choose **0°**. The two contributions to a final 0 add together.
2. Choose **180°**. Now a peak meets a dip. The chance of 0 falls to zero.
3. Switch on **Measure halfway**. Either intermediate answer gives the
   final gate a 50/50 result. Try 100 shots to see what that means in a sample.
4. Compare ordinary copies with an entangled pair. Both can give matching
   answers. A change of measurement can reveal a difference.

The opening card reads IBM's saved bits. The wave and pair diagrams show
ideal predictions. The shot counter samples those odds in the browser.
The guide links to all ten pieces and works without WebGL.

## Singing Braid

[Play Braid 01](https://i-am-the-snail.ch/quantum/?view=braid&braid=0000).
**Play both** plays it first and Braid 03 second. Their third crossing
goes in opposite directions. Both begin with the same four plucks.
In the first ending the strings ring out. In the second the bells take over.
Below the player, **Both paths** mixes two copies of the sound at the same
time. **Mute one path** lets you hear the instrument that had cancelled out.

### What happened on the chip

IBM job `dcj4rhe3bgfs73doj2bg` ran on 19 December 2026. One physical qubit
(number 148 on `ibm_kingston`) ran all 16 circuits, with 2,048 shots per
circuit. It took 11 seconds of charged QPU time. Of 32,768 final readings,
151 differed from the ideal bit, about 0.46%. These counts alone cannot
pinpoint what caused any particular difference.

The four digits in a braid’s name describe crossings in order. Zero sends the
upper strand over the other and one sends it under. Start in |0⟩. A crossing
of the bottom pair gives Rx and the top pair gives Rz. Apply the turns in
the order X, Z, Z, X, with +90° for over and −90° for under. This represents
the [Ising anyon exchange matrices](https://www-thphys.physics.ox.ac.uk/people/SteveSimon/topological2020/TopoBookAug30.pdf#page=133)
up to a common phase. The chip performs single-qubit gates. No anyons
were created. A [Z rotation](https://quantum.cloud.ibm.com/docs/en/api/qiskit/qiskit.circuit.library.RZGate)
can be a software frame change. Barriers preserve the four exchanges in the
submitted circuit. The physical qubit was chosen by its readout calibration
before submission. The preparation script verifies each compiled turn.

The equator in the lesson represents 50/50 odds. After three turns the arrow
points in one of two opposite directions there. The fourth turn takes one
to the north pole (0) and the other to the south pole (1). Only the end was
measured. For this pattern, counting the unders also predicts the ideal
answer. Even gives zero, odd gives one.

### From an answer to a bead

The saved [recording](hardware/braid.json) preserves the exact bit order
returned by IBM. The build checks each string. For Braid 01, shot 150 was
a 1 instead of the predicted 0. Look for the first gold bead on the left.
The replay starts reading answers after the opening 3.2 seconds and plays
that bell at 3.2 + 149/256 seconds. Every 128 answers give one arpeggio
note using the majority voice. Each unexpected bit adds its own accent.
The score chooses the sounds and tempo. The chip supplies the bits.

In [print view](https://i-am-the-snail.ch/quantum/?view=braid&braid=0010&printBraid=1),
the first crossing is at the bottom. The STL includes a round base and
raised bumps at the bead positions. Nearby bumps can fuse. Import in mm,
use supports and inspect the first curves above the base in your slicer.
The default height is 180 mm. The following offline commands rebuild the
player, check every IBM mesh and export all 16 STLs from the project root.

```sh
npm --prefix sculptures run reef
BRAID_ALL=1 node --test sculptures/tests/braid.test.mjs
node sculptures/braid/export.mjs output/singing-braid
```

For a fresh experiment, `sculptures/braid_run.py` has separate
`prepare`, `submit` and `collect` actions. Pass the same new
`--output` directory for all three. Only `submit` spends quantum time.
Keep that directory private. The browser needs just the resulting
`braid.json` file in `sculptures/hardware/`.

## Sculpture gallery

![Alien coral grown from a recorded IBM run](hardware/alien-coral.png)

The image above is an actual viewer export. A
[beginner walkthrough screenshot](examples/walkthrough-preview.jpg) is also included.

## Experiments

Choose **Experiments** in either offline player. The first three scenes last 32 seconds each.
Click Sound for the score. Scrub to pause, save a PNG, or copy a link to that
frame on the web. **Explain this moment** pauses the player and takes you to
a comparison. Open **Can I see an actual result?** to inspect individual shots.
The recording details include a download with every returned bit string.

- [Quantum Eraser](https://i-am-the-snail.ch/quantum/?view=eraser&t=16)
  starts here at column 25. Try Together, Group A and Group B. Each column
  measures the screen and marker 1,024 times. Sorting the marker in the
  erase setting reveals two opposite fringes. Keep path uses a separate
  recording. Each bright result gets a particle. The ribbons and glass
  notes follow the bright fraction within the selected group.
- [Quantum Wildfire](https://i-am-the-snail.ch/quantum/?view=wildfire)
  uses 15 interacting qubits. Pick a starting tree, then try No spark at
  the same round. A tree's colour and the level of its harp note follow
  the fraction of shots where its bit was 1. Each row in the grid comes
  from a new circuit that stops after that many rounds.
- [Quantum Rewind](https://i-am-the-snail.ch/quantum/?view=rewind)
  shares the first six rounds of the centre fire. After six inverse
  rounds 560 of 1,024 shots reproduced the initial 15 bits. A phase
  flip in the middle brought that down to 118. Try the twelve-round
  comparison below the player to see how that ordering can change.
  Each triangular face marks one attempt. Animation matches positions
  in separate lists of shots. It cannot follow a qubit through time.

### RSA in miniature

Choose [15](https://i-am-the-snail.ch/quantum/?view=rsa) or
[21](https://i-am-the-snail.ch/quantum/?view=rsa&n=21) and press **Play the pattern**.
Each of the eight columns gets a note. The more often a column came up,
the louder its note. Switch off the final interference step and listen again.

Job `dcifjess3rfc73b9htj0` used seven seconds on IBM Kingston. The
[four recordings](hardware/periods.json) each contain 4,096 ordered shots
stored as base64, one unsigned byte per shot. The low three bits give a
step before the final mix or a frequency column after it. The upper bits
give a remainder for 15 or a code for 21. **Read a shot** opens the original
digits. The two settings use separate shots.

The [circuits](periods_run.py) demonstrate the period-finding idea behind
Shor’s algorithm with two fixed examples. The repeat is built into the
shortcuts. The browser compares three predictions and checks the small
products. The [width calculator](https://i-am-the-snail.ch/quantum/?view=rsa#rp-size)
counts ideal qubits in [Beauregard’s design](https://arxiv.org/abs/quant-ph/0205095).
It cannot predict the largest number a noisy machine can factor.

### Data and verification

The saved jobs ran on `ibm_kingston` on 18 December 2026. Job
`dcieuuss3rfc73b9grk0` has 96 two-qubit settings in [eraser.json](hardware/eraser.json).
Job `dcieuvu3bgfs73dnhhs0` has 102 fifteen-qubit settings in
[chain.json](hardware/chain.json). The jobs used 28 and 30 QPU seconds.
Each setting stores a SHA-256 digest, the ideal prediction and 1,024
ordered results encoded as base64. Decode as unsigned bytes for Eraser
and little-endian 16-bit words for the chain. The rightmost bit is the
screen or site 1. The browser counts the results locally. Brightness,
colours, camera motion, pitch choices and timing are artistic decisions.

[trilogy_run.py](trilogy_run.py) defines the logical circuits and the IBM
workflow. Its `prepare` action checks wiring and compares compiled and
logical output probabilities in Aer. Only `submit` uses QPU time. The
`collect` action reads the existing job receipt. Keep the private job
directory outside the public build. The generated HTML embeds the two
public JSON recordings.

From the project root, run these offline checks with the project dependencies installed.

```sh
node --test sculptures/tests/trilogy.test.mjs sculptures/tests/periods.test.mjs
.venv/bin/python -m unittest discover -s sculptures/tests -p test_periods_run.py
.venv/bin/python -m unittest discover -s sculptures/tests -p test_trilogy_run.py
```

## Ghost Ink

[Open a hidden drawing](https://i-am-the-snail.ch/quantum/?view=ink#drawing-p2)
and choose **Reveal**. Try **Invert** for the negative. Choose **Keep path**
and try Reveal again. The same drawing all but disappears.

**Make a drawing** opens a 160 × 88 canvas. Draw with a finger or pointer,
stamp a picture, or type up to nine characters and press **Stamp**. Press
**Light it up**. The camera saves a PNG. **Copy hidden link** puts the drawing
in the address after the # sign. The recipient starts with both groups mixed.
Anyone with the link can see it, so only share drawings meant to be public.

The [recording](hardware/eraser.json) comes from the two-qubit Quantum Eraser
experiment. Each original setting has 1,024 shots. The drawing acts as a stencil
that picks between the 0° setting for ink and 180° for paper. The right bit
is the screen, where zero means bright. The left bit is the marker, where
zero means A and one means B. These counts all use the same denominator.

| Experiment and setting | Bright in A | Bright in B | Both |
| --- | ---: | ---: | ---: |
| Erase path · ink | 506 | 9 | 515 |
| Erase path · paper | 7 | 484 | 491 |
| Keep path · ink | 260 | 259 | 519 |
| Keep path · paper | 260 | 238 | 498 |

The [mapping](ink/data.mjs) deals out shuffled shot numbers in repeatable
blocks of 1,024. Each pixel gets three positions, so 42,240 spots reuse
the recordings. Filtering never resamples them. The bars in the guide count
the original shots once. Stars in the background and the orbital lines are
decoration. The score scans 32 strips per pass. Each strip’s busiest band
chooses a pitch, with ties going to the higher band. The number of bright
spots sets the volume. Replay and editing work offline.

## Shader Lab

Open [Shader Lab](https://i-am-the-snail.ch/quantum/?view=shaders) in a
WebGL 2 browser. The three scenes are original GLSL programs. Each one
turns the two ten-qubit recordings and the local shuffle from Entangled
Twins into moving artwork. No new job is submitted.

1. Press **Sound** for the duet and drag on the picture to shift the view.
   Playback is silent until you turn on sound. If you prefer reduced motion
   in your system settings, the first frame waits for you to press Play.
2. Pause at [one second in Quicksilver](https://i-am-the-snail.ch/quantum/?view=shaders&scene=bloom&frame=1&split=50).
   Drag the white line. The left side has fixed settings. The right side
   uses the measurements. Both sides share one clock and camera. Choose
   another recording in the lower left to [compare two IBM circuits](https://i-am-the-snail.ch/quantum/?view=shaders&scene=tide&frame=1&split=50&against=independent)
   at the same strength. The soundtrack and inspector follow the right side.
3. **Trace this second** opens the matching group. Group 2 contains
   pairs 257 through 512. Thirty pairs landed on the same square, 99 shared
   a row and 151 made the same final move. The grid shows how the 30
   matches spread across the 16 reachable squares.
4. Save a PNG with the camera button (2,560 pixels on the long side).
   **Copy a link to this frame** pauses playback. Its URL includes the scene,
   recording, visual input strength, time, view angle and divider position.
   Framing follows the screen size. The single-file offline player can
   export pictures without a server.

| Input per 256 pairs | Lightwell | Quicksilver | Ink Peaks |
| --- | --- | --- | --- |
| Same square | Gate openings | Core size and blending | Sun size and mountain height |
| Same row | Red and blue balance | Metal tint and orbit | Mist colour |
| Same last move | Tunnel turn | Orbit tilt | Sun height |
| Matches per square | Two boxes per gate control size and light | One box per drop controls size and reach | Height along the ridges |

The [signal code](shaders/signal.mjs) interpolates the 32 groups in a loop,
including the last group back to the first. The three dials use centred,
scaled counts clamped to the range −1 to 1. At zero visual input, all dials
are zero and each grid value is one. The root mean square distance from
that flat board drives the tunnel twist, droplet spread and terrain height.
The score and the timeline always
follow the selected data. These mappings and the simulated light are
artistic choices. Only the walk outcomes were measured.

Edit the shader sources in `shaders/` and run `npm --prefix sculptures run reef`
from the project root. The build embeds GLSL and data in both studio pages.
Run `node --test sculptures/tests/shaders.test.mjs sculptures/tests/ink.test.mjs` to check the counts,
interpolation, audio timing and frame link settings.

## Entangled Twins

Open [the duet](https://i-am-the-snail.ch/quantum/?view=twins) or select
**Entangled Twins** in either offline player. Press **Play** and listen
for the two voices. **Shuffled** keeps every landing, but mixes up the
right side. Watch what happens between the creatures. **Independent**
plays a second recording made with the two coins prepared separately.

Select **How it works** and try pair 4. Both halves read `10 10 0`, meaning
row 5, column 5, up. Click **Show in the duet** to see the first gold
thread. The 16 arms on each side grow according to visits to the 16
reachable squares. The 32-second replay follows IBM's shot order. The pace, colours,
curves and music are artistic choices.

Each quarter-second holds 64 pairs. The first left square chooses a note.
If the final moves agree, the right voice joins a fifth higher. Otherwise
the right square picks a delayed reply. Seven or more shared squares in
that group trigger a chime. **Save the measurements** includes the original
ten-bit outcomes, four check histograms, current score and any shuffle map.

| Starting coins | Ideal chance of meeting | Matches in 8,192 pairs | Observed |
| --- | ---: | ---: | ---: |
| Entangled | 12.53% | 770 | 9.40% |
| Independent | 7.83% | 568 | 6.93% |

In the ideal simulation the two preparations give each walker the same
individual landing odds. Their joint results differ. A match alone could
also happen with ordinary coins. The game below the duet shows why even
the best shared plan without communication wins at most three of four
equally likely question pairs.

Fresh pairs of starting coins went through a separate
[CHSH check](https://quantum.cloud.ibm.com/docs/en/tutorials/chsh-inequality)
on physical qubits 71 and 58. They won 27,497 of 32,768 rounds, or 83.91%
(S = 2.713). This supports entanglement of the prepared coins assuming
the chip performs the intended measurements. Settings were grouped on one
device, so the test does not close communication loopholes or establish
that entanglement persisted throughout the walks.

IBM job `dci74qkf4m3s73ccufmg` ran on `ibm_kingston` on 18 December 2026
(Zurich), using 16 seconds of QPU time for both ten-qubit walks and four
two-qubit checks. [twins_run.py](twins_run.py) defines the circuits. Only
the explicit `submit` action spends quantum time. The saved
[recording](hardware/twins.json) stores two base-32 symbols per shot,
left then right. IBM ten-bit strings put the right walk first. There is
no filtering or error mitigation. No IBM connection is needed to rebuild.

Choose **3D print** for a single solid with a shared foot and a bridge
per matched square. More matches make that bridge thicker. Import in
millimetres with Z up, inspect the fine tips and plan for supports.
The mesh passed software checks. It still needs a physical print test. To build a
Twins-first offline page and three 180 mm models, run these commands
from the project root after installing the sculpture dependencies.

```sh
npm --prefix sculptures run reef
node sculptures/twins/export.mjs output/entangled-twins
```

## Ghost Reef

![The saved IBM 3 performance](hardware/ghost-reef-preview.jpg)

Open [the live studio](https://i-am-the-snail.ch/quantum/) or
[ghost-reef.html](ghost-reef.html) directly in a modern WebGL browser.
The file includes five IBM recordings, a simulation, the 3D renderer and
a local print exporter. **MIDI Lab** opens a piano roll with both music pieces.
The [MIDI-first page](../visualizer/dist/index.html) contains the same studio.
Both work offline without credentials.

1. Choose **IBM 3** and press **Play**. Each gold bud marks a result the
   ideal walk could never give. Turn off **Ambient MIDI** to hear only those
   bell notes. Choose **Ideal** to see the underlying fan by itself.
2. For an installation, enable **Loop performance**, press **Play** and enter
   **Full screen**. Controls hide after three seconds. Move the pointer or tap
   to bring them back. Keep the tab visible. Hiding it pauses playback.
3. Scroll below the player or choose **Why the bells?** to try three moves
   on a staircase. Select **Play both walks** for the two animated boards.
   Select **Compare with IBM** to see the recorded finish beside the prediction.
   You can also select a gold bud
   and then **Explain**. The decoder shows the five measured
   bits. Try shot 8 on IBM 3. Its bits `11 10 1` say row 7, column 5 and a
   final move of −1. Getting from row 4 to row 7 takes three +1 moves. That
   contradiction produces one gold bud and the bell E5. Compare it with
   shot 59, which gives the same square and the opposite last move.
4. Open **Which eight answers make the bells ring?** to see all eight patterns, choose any pattern to find
   its first appearance or download all 8,192 shots and timed notes as JSON.
   **Find this moment in the reef** returns to the exact position in playback.
5. Select **3D print**, choose 150, 180 or 220 mm width, and download STL.
   The preview and download use the same complete model at any playback time.
   Import in millimetres with Z up and keep the flat base on the plate.
   Inspect overhangs and thin tips in a slicer and plan for supports. Close
   branches may fuse. STL contains geometry only. No physical print was tested.
6. Choose **Save printable gallery labels** or open the
   [six labels](ghost-reef-labels.html). Print both sheets on A4 and cut out
   one card per piece. Each dot on an IBM card represents a bell in the
   performance. Time moves to the right and higher pitches sit higher up.

![IBM 3 print preview](hardware/ghost-reef-print.jpg)

| Recording | Ghosts out of 8,192 | Ghost share | Position TV distance |
| --- | ---: | ---: | ---: |
| IBM 1 | 259 | 3.16% | 8.20% |
| IBM 2 | 344 | 4.20% | 6.80% |
| IBM 3 | 335 | 4.09% | 7.51% |
| [IBM 4](https://i-am-the-snail.ch/quantum/?run=dci6rgss3rfc73b94pqg) | 318 | 3.88% | 8.31% |
| [IBM 5](https://i-am-the-snail.ch/quantum/?run=dci6rhkf4m3s73ccu4b0) | 289 | 3.53% | 7.10% |

The chip reports a final square and a direction for each fresh copy of the
experiment. Eight combinations contradict the ideal rules. Even one would be
impossible in an ideal sample of any size. The five recordings contain 1,545 in 40,960 shots.
Imperfect operations and readout can both contribute. The counts alone cannot
identify the cause. Other errors can still produce allowed combinations. Position TV
distance ignores direction and compares the overall spread across squares.
The page explains both numbers with examples.

The fan uses 16 ideal position probabilities. Each of the eight unexpected
patterns has a stalk, a pitch and a spiral of spines. The count sets the
stalk length. Each occurrence adds one spine. The curves, colours, pitches
and speed are artistic choices. Playback follows IBM’s order at 256 shots
per second. The device did not supply individual timestamps. The optional
ambient part is synthesized from the separate 16-qubit IBM MIDI recording
in `visualizer/dist/examples/ambient-structured-16q-120.mid`.

### Follow the two gold dots

The boards show the landing chances at the end of each turn. Each
turn goes one square sideways and one vertically. Select consecutive turns
to animate one at a time, or play the full walk. On turn 2, row 2, column 4,
both possible routes finish by going down. The ordinary walk adds their
chances. The quantum walk adds the waves first and squares the size of
the result. **Look closer at turn 2** shows this sum.

| Starting phase of the second wave | Ordinary | Quantum |
| --- | ---: | ---: |
| Cancel (90°) | 6.5% | 0.3% |
| Reef setting (180°) | 6.5% | 6.5% |
| Line up (270°) | 6.5% | 12.6% |

The demo starts on **Cancel** to make the effect easy to see. All three rows are
simulations. The reef used 180°. Its boards first differ on turn 3. IBM
measured the finish only. The moving dots illustrate possible routes.

For the exact calculation, remove the common phase of the two arrivals.
At coin angle θ = 42°, the left contribution is sin³(θ)/2 and the right
contribution has size cos³(θ)/2. The moves add 90° to the relative starting
phase. The diagram uses these two contributions. Tests compare their sum
against the full 8 × 8 simulation throughout the change in phase.

### Reproduce the offline player and prints

From the quantum-music directory, run the following to rebuild both studio
pages and export the ideal model and all five recordings at 180 mm.

```sh
npm --prefix sculptures ci
npm --prefix sculptures run build
node sculptures/reef/export.mjs output/ghost-reef
```

Edit the viewer in `reef/` and run `npm --prefix sculptures run reef` after
changes to the template, styles, code or data. Each entry in
`hardware/replays.json` stores one symbol per shot (base 32, digits 0–9 and
letters A–V) and the SHA-256 of that string. The build checks the order digest,
all 32 outcome counts, the ideal simulation and the original MIDI digest.
The comparison importer retains original `raw_bitstrings` for 8,192-shot runs and
refuses to replace an existing sequence with another. A histogram alone
can support the comparison page but cannot recover a performance.

### Static website

Run `npm --prefix sculptures run site` from the project root. It builds all eight
views, the comparison page and its downloads into a fresh directory in
`dist/`. The last line prints the directory to serve at `/quantum/`. All
links between pages use relative paths. The site reads the saved results
in the browser and requires no credentials or server process of its own.

## Alien coral

Open `comparison.html` for the new artwork view. Choose one of five saved IBM
runs, drag to orbit, adjust **Reach** and **Curl**, try Aurora/Bone/Obsidian, or
**Regrow composition**. **Compare with ideal math** reveals a matched simulation
beside the hardware coral. Vessel and relief modes remain available.

There is no original coral model. The circuit's exact probabilities come from
quantum math; IBM's probabilities come from counting measurements. Sixteen
position probabilities feed sixteen branch families. Higher chances increase
the main limb's length, thickness, and initial elevation. A deterministic hash
of the sorted raw counts seeds a classical generator for branch angles and bends.
Each main limb branches twice, and its children branch again. This is procedural
art driven by quantum data; a classical random source could also drive it.

Switching runs changes both the measured growth weights and the artistic seed.
That rearrangement can amplify small data changes visually; it is not a measure
of hardware error. In comparison mode, ideal and hardware use the **same seed**,
growth settings, camera, and probability denominator. The displayed TV distance
always compares the original distributions, unaffected by art controls.

The geometry uses a smooth union of tapered capsules, marching tetrahedra,
removal of detached voxel islands, and six pairs of surface-smoothing passes.
The saved defaults and slider extremes pass connectedness, manifold-edge,
winding, and positive-volume checks. Thin branches and overhangs will need
slicer inspection and likely supports; no physical coral print has been tested.

**Save image** exports the current view as PNG. **Download STL** exports its
geometry in millimeters, Z-up; it omits the preview material. **Save art recipe**
records probabilities, composition seed, growth settings, material, and camera.
Its hardware geometry can be reproduced with
`buildCoral(recipe.probabilities.hardware, recipe.coral)` from `coral.mjs`.
The page does not yet import recipes. Existing raw-run downloads stay available.
All controls reuse saved measurements and spend **zero additional QPU time**.

## Open the studio

From the repository root:

```sh
python3 sculptures/serve.py
```

Open <http://127.0.0.1:8771/>. Alternatively, run `npm start` from `sculptures/`.
The server binds only to localhost. Use `--port 8772` if 8771 is occupied.
Stop it with Ctrl-C. Loading `index.html` directly from a `file:` URL is not
supported because the viewer uses JavaScript modules.

Open <http://127.0.0.1:8771/comparison.html> for the recorded hardware comparison.
You can also open **`comparison.html` directly from disk** with its companion
files in this folder. The comparison now uses `comparison.bundle.js`, which
contains its 3D libraries and all saved runs: it needs no module loading, JSON
fetches, server, credentials, or IBM connection. The main interactive studio
(`index.html`) still requires the local server.

The old comparison left empty fields when opened as `file://` because the
browser blocked its JavaScript modules and data fetch. The saved measurements
were intact; another quantum run was not needed to fix that. The bundled viewer
removes those requests and shows a loading/error message if its files are missing.

Choose **Bloom**, **Rift**, **Echo**, **Petal**, **Duet**, or **Lantern** in the
study menu or the gallery below the viewer. Duet is the initial study. Drag to orbit,
scroll/pinch to zoom, or use the rotation and camera-reset buttons. Adjust the
walk steps, coin angle, initial phase, and phase lens to find a new form.
The Quantum/Classical switch compares coherent interference with its dephased
probability evolution. The Probability tab displays the **raw**, unbinned
position distribution; brightness is square-root scaled separately for each
result. The displayed peak probability gives that scale's maximum.

The material buttons change appearance only. Surface softness, wave height, and
the Relief/Vessel switch change the geometry without changing probabilities.
**Watch it grow** replays steps zero through the current selected step (or 24
when starting at zero), at 400 ms per frame. Pause it or change a control to
stop. This is an educational playback speed, not physical quantum time.
**Discover a variation** chooses fresh classical parameter settings; the
simulation remains deterministic and the saved JSON records the complete recipe.

## How the shapes happen, in plain English

The local simulator’s **Where does the shape come from?** link opens an illustrated,
live walkthrough. Its diagrams use the current settings, so they change with
your experiment.

1. **Start somewhere.** Imagine a walker on a board. It can start on one
   square or in a superposition of two starting squares.
2. **Keep track of its possible routes.** A quantum coin mixes directions on
   each move. Each route carries an amplitude: a small number with a size and
   phase, which can be pictured as a turning arrow.
3. **Let the routes meet.** Arrows pointing the same way add. Opposing arrows
   can cancel. Square the combined arrow's length to get the chance of an
   outcome. Sum the two coin outcomes to get the chance at each board square.
4. **Turn chance into a surface.** The program groups nearby squares, smooths
   their values and maps higher chances to greater height. A relief rises above a flat tile; a
   vessel wraps the map around a cylinder and pushes the wall outward.

The first three steps determine the probability distribution. The final step
sets the shape. The material, smoothing, and choice of tile or vessel
are classical design choices. These are sculptures of calculated probability
maps, rather than direct images of individual particles.

Try **Duet**, then move **Between the origins** from 0° to 180°. You change the
relative phase of the starting places, so later routes meet differently.
Compare with **Classical**: ordinary probabilities add without cancellation,
and the phase sliders have no effect. The walkthrough includes buttons to try
these changes, plus answers about real hardware, the 13 qubits, and entropy.

## Exports and examples

- **Download sculpture:** a closed binary STL, in millimeters, rotated Z-up with
  the flat bottom at Z=0. The base is 160 × 160 × 3 mm, with up to the selected
  relief height above it. Vessel mode creates a 120 mm tall open-top form with
  a 40 mm core radius, probability-driven outward bulges, a 2.4 mm **radial**
  wall, and a 3 mm bottom. Radial wall thickness is not a guarantee of the
  minimum surface-normal thickness at steep ridges. The STL contains geometry,
  not the preview material.
- **Save image:** a PNG of the current 3D camera view, or the raw probability
  map when that tab is selected.
- **Save experiment:** JSON containing model parameters, provenance, the full
  64 × 64 probability distribution, and the geometry mapping. The prototype
  does not yet have a JSON import UI.

The `examples/` folder includes reproducible STL and JSON files for all six
presets. Regenerate them with `npm run examples`. Relief STLs have 19,584
triangles; vessel STLs have 37,440. The meshes pass manifold-edge and winding tests; inspect scale,
layer settings and bed fit in your slicer before printing. No physical print
has been tested.

## The quantum model

This is an alternate-axis discrete-time coined quantum walk on a periodic
64 × 64 grid: six position qubits for X, six for Y, and one coin qubit
(**13 simulated qubits**). The engine stores 8,192 complex amplitudes.

With one origin the walker starts at `(32,32)`. With two origins its position
state is `(|28,32> + exp(i sourcePhase)|36,32>)/sqrt(2)`: one walker in a coherent
spatial superposition, not two walkers. The coin state in both cases is
`(|0> + exp(i phi)|1>)/sqrt(2)`. Each complete step applies:

1. Coin `C(theta) = [[cos(theta), sin(theta)], [sin(theta), -cos(theta)]]`.
2. Shift X by +1 for coin 0, or -1 for coin 1.
3. Apply the same coin again, then conditionally shift Y.
4. Apply the position phase `exp(i lens * ((x-32)^2 + (y-32)^2) / 64)`.

At 45 degrees the coin is a Hadamard gate. The phase lens is a synthetic
quadratic potential, not an optical component. Adding the squared lengths of the
amplitudes for both coin values gives each position’s probability. No measurements
are performed between steps. The UI's maximum of 24 steps prevents the wave
from reaching the periodic boundary, including from either of the two origins.
The classical comparison applies the
squared coin-matrix entries as transition probabilities after each substep,
equivalent to full dephasing; the initial probabilities are 50/50, so the
coin phase, relative source phase, and lens have no effect on it. Its two-origin start is
an incoherent 50/50 mixture. It is a persistent-coin walk, not an arbitrary
Gaussian substituted for the quantum result.

Reference background: [Alternate two-dimensional quantum walks with a single-qubit coin](https://arxiv.org/abs/1107.4400)
and [Discrete-time quantum walks](https://arxiv.org/abs/quant-ph/0507264).

## From probabilities to a solid

The physical form includes intentional classical design choices:

1. Sum neighboring 2 × 2 sites to remove the unoccupied checkerboard parity
   cells of this walk, producing a 32 × 32 field.
2. Apply a separable Gaussian blur with the chosen softness, measured in binned
   cells. Boundary values are clamped. This is a display filter, not quantum
   decoherence, and its values are not reported as raw probabilities.
3. Set normalized height to `sqrt(smoothed p / max(smoothed p))`.
4. **Relief:** bilinearly sample that field over a 96 × 96 quad mesh, taper the
   outer 5.5% of each edge, scale height, and add a 3 mm solid base.
   **Vessel:** map horizontal position to angle and vertical position to height,
   with `radius = 40 mm + selectedHeight * mappedProbability * taper`.
   Fade the seam over 5.5% and the foot/rim over 10%. Build an inner wall at
   2.4 mm less radius on matching height levels, join the rim, and close the
   bottom. The inner floor is at 3 mm; the open rim is at 120 mm.

Each studio shape and animation frame is independently height-normalized. Compare the raw probability
readouts, not the relative height of two sculptures, for a statistical claim.
These small walks are easily classically simulatable; the surface is an
interpretation of the probability distribution, not a direct picture of a
quantum wavefunction or a quantum speedup. The dedicated hardware comparison
instead uses **one shared normalization peak across every recorded run** and
its exact and simulated-shot references.

## The real IBM experiment

The first IBM recording of Duet dates from **11 December 2026**. The same
walk ran twice on **12 December** and twice more on **18 December** (Zurich
dates). The comparison uses raw counts and the exact ideal prediction. Select any recording under
**Choose a recorded quantum seed**.

![Matched alien coral: exact simulation beside IBM hardware](hardware/alien-coral-comparison.jpg)

The original recording:

| Item | Recorded value |
| --- | --- |
| Backend | `ibm_kingston` |
| Job ID | `dce7fsl97ukc738s5ao0` |
| Walk | Periodic 8 × 8 board, three steps, two starting places |
| Physical qubits | 5 |
| Measurements | 8,192 |
| QPU time charged | **4 seconds** |
| Compiled circuit | 49 CZ gates, depth 141 |
| Hardware vs exact total variation distance | **8.20%** |
| Ideal sampling-only middle 95% range | **1.03–2.29%**, over 2,000 simulated experiments |

The complete collection (each run uses 8,192 shots):

| Run | Date | IBM job | TV vs exact | QPU time |
| --- | --- | --- | --- | --- |
| 1 | 11 Dec 2026 | `dce7fsl97ukc738s5ao0` | 8.20% | 4 s |
| 2 | 12 Dec 2026 | `dcejoh0m0k8s738mmdlg` | 6.80% | 4 s |
| 3 | 12 Dec 2026 | `dcejoqd97ukc738snkrg` | 7.51% | 4 s |
| 4 | 18 Dec 2026 | `dci6rgss3rfc73b94pqg` | 8.31% | 5 s |
| 5 | 18 Dec 2026 | `dci6rhkf4m3s73ccu4b0` | 7.10% | 5 s |

IBM charged **22 seconds for 40,960 shots** across five independent jobs.
The first job used physical layout `[2, 16, 23, 1, 3]`. Runs 2 and 3 used
`[123, 143, 144, 122, 136]`. Runs 4 and 5 used `[16, 2, 1, 23, 3]` and
shared the same compiled circuit. Qubit placement, calibration and sampling
variability can all contribute to the differences between recordings.

This is a smaller edition of the gallery's 64 × 64, 20-step Duet. It retains
the same walk rules, a 42° coin angle, 90° initial coin phase, and 180° relative
phase between the two starting places. The lens is zero. The smaller board is
periodic, so routes can wrap around it. With fewer positions and steps, the
result has broad bands rather than the full gallery sculpture's fine ripples.

The uncompressed walk would use seven qubits. Each step flips the X and Y
position parities predictably, so their two low bits need not occupy physical
qubits. The hardware runs the five remaining qubits. The decoder restores
the two known bits and adds the counts for both coin values. **All shots are retained.** This is an exact
encoding optimization, not filtering measurements that disagree with theory.
The compact circuit and browser simulation agree within 1e-12; the validation
also covers 30 configurations across grid sizes, step counts, and origins.

The viewer offers exact probabilities or one seeded finite-shot simulation
on the left, with the selected job's hardware counts on the right. Cameras move
together. Changing runs preserves the camera, form, and reference choice;
the job selection is recorded in `?run=JOB_ID` for refreshes or bookmarks.
The latest run and alien coral form are selected by default. The growth scale
and map brightness are shared across all runs. Surface modes also share their
smoothing and height scale. The exact and seeded finite-shot probability
references stay fixed across repeats; the coral composition seed changes with
the selected run and is matched between the two views.
The overview table, job metadata, beginner examples, and exports identify the
actual recording. Switching and exporting consume no additional QPU time.

The comparison includes a beginner guide beside the results. It decodes a
recorded five-bit outcome, derives a position's measured probability from its
shot count, and explains total variation with a 50/50 versus 60/40 example.
Expandable notes cover the five-qubit encoding and the TV calculation; the
visible explanation distinguishes sampling variation, hardware noise, and
the artistic probability-to-surface mapping. The numerical examples come
from the saved run, and captions follow the selected form and simulation mode.

**What the difference means:** total variation distance is half the sum of
absolute differences between position probabilities. Zero means identical
distributions; one means disjoint support. The observed 8.20% exceeds the
1.03–2.29% middle range from 2,000 ideal 8,192-shot trials. That is consistent
with device noise beyond ordinary finite-shot variation. It is not a fidelity
score, a percentage of individual shots that were wrong, or proof of which
gates caused the difference. The sampling range is not a confidence interval
for hardware error. No error mitigation, dynamical decoupling, or gate/measurement
twirling was used.

The [run collection](hardware/runs.json) contains each job's raw bitstring
counts, all three distributions, job metrics, physical layout, recipe, and
sampling seed. `hardware/runs/JOB_ID/` holds the per-job data plus STL and
experiment JSON files using the collection's shared scale. The original
single-run exports in `hardware/duet-*` remain archived with their original
single-run scale. The original QPY circuits, individual shot strings, and
submission records are retained in the ignored directories
`output/ibm-sculptures-2026-12-11/`, `output/ibm-sculptures-2026-12-12-run-2/`,
`output/ibm-sculptures-2026-12-12-run-3/`, `output/ibm-sculptures-2026-12-18-run-4/`
and `output/ibm-sculptures-2026-12-18-run-5/`.

Append or update recordings and rebuild all shared-scale exports and the
bundled viewer, without IBM access. Existing jobs are preserved and deduplicated
by job ID; a new input never silently removes earlier runs. Inputs must share
the same recipe and ideal prediction.

```sh
# From the repository root:
npm --prefix sculptures ci
node sculptures/build-hardware-comparison.mjs sculptures/hardware/duet-comparison.json
```

The command above retains the later runs already in `hardware/runs.json`.
Pass more `comparison.json` paths to add more completed jobs. After editing
`comparison.mjs`, its imported modules, or the collection directly, rebuild with
`npm --prefix sculptures run build`. Changes to `comparison.html` or
`comparison.css` alone need no rebuild. The generated bundle is included so opening the viewer needs no
package installation. Esbuild is only a development dependency.

For a **new** hardware experiment, `hardware_run.py` separates preparation,
submission, and collection. Use a new output directory. `prepare` compares
the exact model, compiles for the backend, and estimates usage without submitting.
**Only `submit` consumes QPU allowance.** `collect` retrieves an existing job.
The script refuses to resubmit a directory containing a submission record,
including an uncertain submission that must first be reconciled in IBM Workloads.

```sh
.venv/bin/python sculptures/hardware_run.py prepare --output output/new-sculpture-run
# Inspect output/new-sculpture-run/prepared.json before spending allowance.
.venv/bin/python sculptures/hardware_run.py submit --output output/new-sculpture-run
.venv/bin/python sculptures/hardware_run.py collect --output output/new-sculpture-run
node sculptures/build-hardware-comparison.mjs output/new-sculpture-run/comparison.json
```

The script uses the existing private `quantum-music-open` account and checks
for the Open Plan. Preparation caps its usage estimate at 15 seconds; submission
sets a 30-second execution limit. Actual charged usage comes from IBM job metrics.

## Validation

```sh
cd sculptures
npm test
```

Node's built-in test runner checks the analytic first step, probability
conservation, symmetry, phase sensitivity, the classical comparison, raw-data
preservation, closed meshes, consistent face winding, positive volume, and
STL units/orientation, vessel cavity/wall separation, and reproducible exports.
It also verifies that saved IBM counts reproduce the displayed probabilities
without discarded shots, that all jobs use a shared scale, and that per-job
STLs and JSON exports preserve geometry and provenance. Duplicate jobs,
incompatible recipes, and inconsistent counts are rejected. Running these
tests needs no npm install; rebuilding the viewer needs the development dependency.

Five independent gate-circuit results generated with Qiskit are committed as
fixtures. They include nonzero lens/phase, coherent two-origin starts, and periodic-boundary cases. To
regenerate them with the music project's existing Python environment:

```sh
# From the repository root:
.venv/bin/python sculptures/tests/generate_qiskit_reference.py
```

That script constructs the coin from Z and Ry gates, the conditional shifts
as permutation gates, and the lens with a diagonal gate. It uses Qiskit's
Statevector locally and never connects to IBM. The browser engine must match
the resulting position distributions to within 1e-12.

Validate the compact hardware circuit locally (no IBM access or submission):

```sh
.venv/bin/python -m unittest discover -s sculptures/tests -p 'test_hardware_run.py' -v
```

## Files

`walk.mjs` contains the simulation and surface mapping; `mesh.mjs` contains
solid geometry and STL encoding; `app.mjs` renders the studio; `learning.mjs`
updates the beginner diagrams; `experiment.mjs` supplies the shared export
schema. `hardware_run.py` prepares, submits, or collects the small IBM experiment;
`build-hardware-comparison.mjs` maintains its run collection and saved assets;
`comparison-data.mjs` validates recordings and shares the mapping;
`comparison.mjs` renders the comparison; `build-comparison-viewer.mjs` bundles
the viewer and recordings into the classic script `comparison.bundle.js`.
Three.js r180 and
OrbitControls are vendored under their MIT license in `vendor/`.
