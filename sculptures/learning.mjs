import { simulateWalk } from './walk.mjs';

// Visuals are computed from the current experiment, including the classical mode.
export function drawChance(canvas, result, { source = false } = {}) {
  const ctx = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
  ctx.fillStyle = '#162225'; ctx.fillRect(0, 0, w, h);
  const side = Math.min(w - 32, h - 16), ox = (w - side) / 2, oy = (h - side) / 2, cell = side / result.size;
  ctx.strokeStyle = '#304344'; ctx.lineWidth = 0.5;
  for (let i = 0; i <= 8; i++) {
    const d = i * side / 8;
    ctx.beginPath(); ctx.moveTo(ox + d, oy); ctx.lineTo(ox + d, oy + side); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ox, oy + d); ctx.lineTo(ox + side, oy + d); ctx.stroke();
  }
  for (let y = 0; y < result.size; y++) for (let x = 0; x < result.size; x++) {
    const value = result.probabilities[y * result.size + x]; if (value < 1e-10) continue;
    const p = Math.sqrt(value / result.peak);
    ctx.fillStyle = `rgb(${Math.round(30 + 180 * p)},${Math.round(70 + 165 * p)},${Math.round(76 + 100 * p)})`;
    if (source) { ctx.beginPath(); ctx.arc(ox + (x + 0.5) * cell, oy + (y + 0.5) * cell, 5, 0, 2 * Math.PI); ctx.fill(); }
    else ctx.fillRect(ox + x * cell, oy + y * cell, Math.max(1, cell), Math.max(1, cell));
  }
}

export function updateLesson(state, result, drawForm) {
  const $ = id => document.getElementById(id);
  drawChance($('lesson-start'), simulateWalk({ ...state, steps: 0 }), { source: true });
  const early = Math.min(state.steps, 4);
  drawChance($('lesson-spread'), simulateWalk({ ...state, steps: early }));
  drawChance($('lesson-chance'), result);
  drawForm($('lesson-form'), state);
  $('start-story').textContent = state.sources === 2
    ? `One walker starts ${state.classical ? 'with a 50/50 chance of either starting place' : 'in a blend of two possible starting places'}, eight grid squares apart. The two dots above are those places.`
    : 'The walker starts in the middle of a 64 × 64 board. That is a location in the calculation, like a piece on a chessboard.';
  $('routes-story').textContent = state.classical ? 'The classical coin mixes ordinary probabilities for left and right, then up and down. The simulator adds those chances after every move.' : 'A quantum “coin” mixes left and right, then up and down. The simulator keeps track of amplitudes until the last step.';
  $('interference-story').textContent = state.classical ? 'Classical probabilities can only add. There are no phase arrows to cancel, so changing either starting phase or the phase lens leaves this map unchanged.' : 'Each route carries a size and a phase, like a tiny turning arrow. Arrows that line up add; opposing arrows can cancel. Squaring the combined arrow’s length gives the chance of an outcome.';
  $('spread-story').textContent = `Your ${state.classical ? 'classical' : 'quantum'} walk after ${early} ${early === 1 ? 'step' : 'steps'}.`;
  $('chance-story').textContent = `After ${state.steps} steps, the most likely single square has a ${(result.peak * 100).toFixed(2)}% chance. ${state.classical ? 'This view adds probabilities, with no interference.' : 'Brightness shows chance, not the arrows themselves.'}`;
  $('form-story').textContent = state.form === 'vessel'
    ? 'The map wraps around a hollow vessel. More likely places push the wall outward. The seam, foot and rim are softened; a flat bottom closes the object.'
    : 'More likely places become higher points. The drawing program smooths neighbouring points and adds a solid base for printing.';
}
