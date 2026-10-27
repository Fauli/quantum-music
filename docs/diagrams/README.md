# README diagrams

The main README embeds PNG images so its diagrams remain visible in Markdown
viewers that do not support Mermaid. The matching `.mmd` files are editable
Mermaid sources; `mermaid-config.json` keeps the colors and typography consistent.
No diagram tools are required to run the music sequencer.

To regenerate an image, install/use Mermaid CLI (these exports used version
12.0.0), then run from the project root:

```sh
npx --package @mermaid-js/mermaid-cli@12.0.0 mmdc \
  -i docs/diagrams/process.mmd -o docs/diagrams/process.png \
  -c docs/diagrams/mermaid-config.json -b white -s 2 --size 1600
```

Repeat for `interference` and `bits-to-notes`. Mermaid CLI uses a headless
browser to render images. Its browser dependencies are separate from the Python
music environment.

The diagrams describe the actual implementation:

- `process`: circuit, final measurement, classical musical mapping, playback.
- `interference`: ideal single-bit probabilities at superposition 1,
  entanglement 0, and interference 0 / 0.5 / 1.
- `bits-to-notes`: the worked `10111001` example on the second step with
  techno, C minor, 120 BPM, spice 0, static progression, and no swing.

Their facts are checked by the existing physics and worked-example tests.
Diagram assets and sources are included by `package_project.py`.
