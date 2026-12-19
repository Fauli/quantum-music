# Quantum Wave Studio · MIDI Lab

Open [MIDI Lab online](https://i-am-the-snail.ch/quantum/?view=midi) or
[MIDI Lab offline](dist/index.html) to play the music or
[Ghost Reef](../sculptures/ghost-reef.html) to explore the sculpture. Both
files include all eight views, the examples and the saved IBM measurements.

The [General Intro](https://i-am-the-snail.ch/quantum/?view=intro) starts with
a single bell. Try changing the phase of a qubit before tackling the 16 digits
in the bass example below. The exercises run in your browser.

In [Singing Braid](https://i-am-the-snail.ch/quantum/?view=braid), turn
a glass sculpture, compare two musical endings and print your favourite
of 16 recordings. Each gold bead marks an unexpected reading.

Open [Experiments](https://i-am-the-snail.ch/quantum/?view=eraser) to hear
Eraser, Wildfire and Rewind. Each plays a new score from recorded measurements.
[Ghost Ink](https://i-am-the-snail.ch/quantum/?view=ink) turns a drawing into a bell pattern.
Try [Shader Lab](https://i-am-the-snail.ch/quantum/?view=shaders) for three
live WebGL scenes that follow the Entangled Twins recording and duet.
In [Entangled Twins](https://i-am-the-snail.ch/quantum/?view=twins), the two
voices come from paired walks on ten qubits. Switch to Shuffled to hear
what changes when the right voice switches partners. Switching views pauses playback
and keeps your place. Replays use no additional quantum time.

The [earlier owner-only site](https://quantum-music-lab-franz.ecks0fa.chatgpt.site)
has its own deployment.

## Run locally

You can open either HTML file offline. For a local web server, run

```sh
python3 -m http.server 8765 --bind 127.0.0.1 --directory visualizer/dist
```

Open <http://127.0.0.1:8765>. Use a browser with Web Audio for playback
and WebGL for the reef. Matching your own report to a MIDI file requires
Web Crypto, available on localhost and HTTPS.

## Use it

1. Choose Techno or Ambient and press Play. Both included IBM examples are
   16 bars at 120 BPM, using the same saved 16-qubit measurement batch.
2. Click a note to see its timing, pitch, velocity, and source bits. Arrow keys
   navigate notes. Press **Hear it** to listen to that note alone. The inspector
   explains when the composer fixed the root or reused an earlier pitch choice.
3. Use the track buttons to mute a voice, the position slider to seek, and BPM
   to change playback speed. The downloaded MIDI retains its original tempo.
4. Under **How it works**, follow the second Techno bass note from shot 2 to
   B♭2. The underlined bass digits `110` give 4 + 2 + 0 = 6. The pitch table maps
   that to the seventh note of C minor. The first bass note follows a different
   rule. The chord fixes the first note of that bar at C.
5. Load your own `.mid`, optionally with the matching version-4 `.json` report.
   The report can be loaded later. A file hash and every note event must match.

The browser reads your files locally. A MIDI file contains playing instructions.
It has no way to show which quantum shot led to a particular note. That link
lives in the matching JSON report.

## Supported MIDI

Standard MIDI files format 0 and 1, with musical ticks per beat. Files are
limited to 5 MB and 5,000 notes. Running status, velocity-zero note-off and tempo
changes are supported. The BPM control scales the entire tempo map. Bar labels
use the first time signature. SMPTE timing and format 2 are rejected clearly.
The preview synth does not interpret sustain, pitch bends, programs or drum kits.
Use Ableton for the complete instrument performance.

## Source and verification

Edit the sources below. The shared build writes both entry pages, including
`dist/index.html`. From the project root run `npm --prefix sculptures ci` once
and `npm --prefix sculptures run reef` after changes.

- `player.html` and `dist/style.css` contain the player interface.
- `dist/explain.mjs` translates the note trace into plain language.
- `../sculptures/reef/build.mjs` verifies and bundles the two MIDI files,
  reports, player and shared studio.
- `dist/midi.mjs`: bounded MIDI parser and note-trace matching.
- `dist/audio.mjs`: Web Audio preview with pause, seek, mute and loop.
- `dist/app.mjs`: piano roll, local file import and educational views.
- `dist/examples/`: two generated `.mid` / `.json` pairs. These contain recorded
  measurements and job provenance, never account credentials.
- `.openai/hosting.json`: private Sites deployment identity and static directory.

```sh
node --test visualizer/tests.mjs sculptures/tests/*.test.mjs
```

Tests compare every browser-parsed event to the Python export, cover MIDI tempo
changes and running status, reject malformed input, and check playback setup and
cancellation. UI checks cover playback, tempo, zoom, muting, note inspection,
mode selection, standalone MIDI import, later report attachment, rejection of
mismatched reports, and a 390-pixel layout without page overflow.

The browser player follows the Web Audio scheduling approach described in
[MDN's sequencing guide](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Advanced_techniques).
The Ableton steps link to [Ableton's MIDI guide](https://help.ableton.com/hc/en-us/articles/209068169-Understanding-MIDI-files).

## Publish

The static `dist/` directory can be served by any static host. The managed Sites
publication uses an isolated copy of this folder and its manifest, preserving
the main Git repository. No quantum credentials or private `output/` tree are
part of the website. Keep the existing Site ID and owner-only audience when
updating this deployment.
