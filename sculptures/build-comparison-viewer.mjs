import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

// A classic, self-contained script also runs from file://. All data and libraries
// are bundled: the viewer never fetches JSON, modules, or remote resources.
await build({
  entryPoints: [fileURLToPath(new URL('./comparison.mjs', import.meta.url))],
  outfile: fileURLToPath(new URL('./comparison.bundle.js', import.meta.url)),
  bundle: true, format: 'iife', target: ['es2020'], minify: true,
  legalComments: 'eof',
  alias: { three: fileURLToPath(new URL('./vendor/three.module.js', import.meta.url)) }
});
console.log('Built comparison.bundle.js with saved runs and local 3D libraries.');
