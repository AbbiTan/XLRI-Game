import './paving.mjs';
// Bundles src/main.js into dist/game.js (a single classic script, so the game
// runs from any static host, or from a local web server, with no install).
import * as esbuild from 'esbuild';

const watch = process.argv.includes('--watch');
const opts = {
  entryPoints: ['src/main.js'], bundle: true, format: 'iife', outfile: 'dist/game.js',
  minify: !watch, sourcemap: watch ? 'inline' : false, target: ['es2020'],
  loader: { '.json': 'json' }, logLevel: 'info', legalComments: 'none',
};
if (watch) { const ctx = await esbuild.context(opts); await ctx.watch(); console.log('watching…'); }
else await esbuild.build(opts);
