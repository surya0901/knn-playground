import { classify, leaveOneOut, sweepK } from './knn.js';
import { PRESETS, seeded } from './datasets.js';

const COLORS = ['#e3a43c', '#3fb5a3', '#e0665a'];
const NAMES = ['amber', 'teal', 'coral'];
const CELL = 6; // decision regions are computed on a grid of CELL px squares

const plane = document.getElementById('plane');
const ctx = plane.getContext('2d');
const sweep = document.getElementById('sweep');
const sweepCtx = sweep.getContext('2d');
const readout = document.getElementById('readout');

const state = {
  points: PRESETS.blobs(seeded(7)),
  active: 0,
  k: 5,
  metric: 'euclidean',
  weighted: false,
  hover: null, // { x, y } in 0..1, or null
};

// The shaded regions only change when points or model settings change, so
// they are painted once into this offscreen canvas and reused on every hover.
const regions = document.createElement('canvas');
regions.width = plane.width / CELL;
regions.height = plane.height / CELL;
const regionsCtx = regions.getContext('2d');

const options = () => ({ k: state.k, metric: state.metric, weighted: state.weighted });
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const COLOR_RGB = COLORS.map(rgb);

// ---------- drawing ----------

function paintRegions() {
  const { width, height } = regions;
  const image = regionsCtx.createImageData(width, height);

  if (state.points.length > 0) {
    for (let gy = 0; gy < height; gy++) {
      for (let gx = 0; gx < width; gx++) {
        const query = { x: (gx + 0.5) / width, y: (gy + 0.5) / height };
        const { label, votes } = classify(state.points, query, options());

        // Opacity follows how one-sided the vote was, so contested areas
        // near a boundary fade out instead of looking as certain as the rest.
        let total = 0;
        for (const v of votes.values()) total += v;
        const confidence = votes.get(label) / total;

        const i = (gy * width + gx) * 4;
        const [r, g, b] = COLOR_RGB[label];
        image.data[i] = r;
        image.data[i + 1] = g;
        image.data[i + 2] = b;
        image.data[i + 3] = 30 + 70 * confidence;
      }
    }
  }
  regionsCtx.putImageData(image, 0, 0);
}

function draw() {
  const { width, height } = plane;
  ctx.fillStyle = '#111315';
  ctx.fillRect(0, 0, width, height);

  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(regions, 0, 0, width, height);

  const result = state.hover && state.points.length ? classify(state.points, state.hover, options()) : null;

  if (result) {
    const hx = state.hover.x * width;
    const hy = state.hover.y * height;
    ctx.lineWidth = 1;
    for (const { point } of result.neighbours) {
      ctx.strokeStyle = COLORS[point.label];
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(point.x * width, point.y * height);
      ctx.stroke();
    }
  }

  for (const point of state.points) {
    ctx.beginPath();
    ctx.arc(point.x * width, point.y * height, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = COLORS[point.label];
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#111315';
    ctx.stroke();
  }

  if (result) {
    ctx.beginPath();
    ctx.arc(state.hover.x * width, state.hover.y * height, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#111315';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = COLORS[result.label];
    ctx.stroke();
  }

  describe(result);
}

function describe(result) {
  if (!result) {
    readout.textContent = state.points.length
      ? 'Hover over the plane to see which neighbours vote.'
      : 'No points yet. Click to add some, or load a preset.';
    return;
  }

  const tally = [...result.votes.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([label, weight]) => `${NAMES[label]} ${state.weighted ? weight.toFixed(1) : weight}`)
    .join(', ');

  readout.replaceChildren(
    'Prediction: ',
    Object.assign(document.createElement('b'), { textContent: NAMES[result.label], style: `color:${COLORS[result.label]}` }),
    `  ·  votes: ${tally}`,
  );
}

function drawSweep() {
  const { width, height } = sweep;
  sweepCtx.clearRect(0, 0, width, height);

  const ks = [];
  for (let k = 1; k <= 25; k += 2) ks.push(k);
  const results = sweepK(state.points, ks, options());
  if (results.length === 0) return;

  const slot = width / ks.length;
  const base = height - 14;

  sweepCtx.font = '10px ui-monospace, Menlo, monospace';
  sweepCtx.textAlign = 'center';

  for (const { k, accuracy } of results) {
    const i = ks.indexOf(k);
    const h = Math.max(1, accuracy * (base - 4));
    // The slider allows even k too. Light the nearest odd bar.
    const current = k === state.k || k === state.k + 1;
    sweepCtx.fillStyle = current ? '#e8e4da' : '#3a4047';
    sweepCtx.fillRect(i * slot + 2, base - h, slot - 4, h);
    sweepCtx.fillStyle = current ? '#e8e4da' : '#8d9299';
    if (i % 2 === 0) sweepCtx.fillText(String(k), i * slot + slot / 2, height - 2);
  }
}

// Everything that depends on the points or the model.
function refresh() {
  paintRegions();
  const accuracy = leaveOneOut(state.points, options());
  document.getElementById('accuracy').textContent = accuracy === null ? '–' : `${(accuracy * 100).toFixed(1)}%`;
  document.getElementById('count').textContent = state.points.length;
  drawSweep();
  draw();
}

// ---------- input ----------

function toPlane(event) {
  const box = plane.getBoundingClientRect();
  return {
    x: Math.min(1, Math.max(0, (event.clientX - box.left) / box.width)),
    y: Math.min(1, Math.max(0, (event.clientY - box.top) / box.height)),
  };
}

plane.addEventListener('pointermove', (event) => {
  state.hover = toPlane(event);
  draw();
});

plane.addEventListener('pointerleave', () => {
  state.hover = null;
  draw();
});

plane.addEventListener('pointerdown', (event) => {
  const at = toPlane(event);

  if (event.shiftKey) {
    if (state.points.length === 0) return;
    let closest = 0;
    let best = Infinity;
    state.points.forEach((p, i) => {
      const d = Math.hypot(p.x - at.x, p.y - at.y);
      if (d < best) [best, closest] = [d, i];
    });
    state.points.splice(closest, 1);
  } else {
    state.points.push({ ...at, label: state.active });
  }
  refresh();
});

const classBox = document.getElementById('classes');
COLORS.forEach((color, label) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.setAttribute('role', 'radio');
  button.setAttribute('aria-label', NAMES[label]);
  button.style.setProperty('--swatch', color);
  button.addEventListener('click', () => {
    state.active = label;
    syncClasses();
  });
  classBox.append(button);
});

function syncClasses() {
  [...classBox.children].forEach((button, label) => {
    button.setAttribute('aria-checked', String(label === state.active));
  });
}

document.getElementById('k').addEventListener('input', (event) => {
  state.k = Number(event.target.value);
  document.getElementById('k-out').textContent = state.k;
  refresh();
});

document.getElementById('metric').addEventListener('change', (event) => {
  state.metric = event.target.value;
  refresh();
});

document.getElementById('weighted').addEventListener('change', (event) => {
  state.weighted = event.target.checked;
  refresh();
});

document.querySelectorAll('[data-preset]').forEach((button) => {
  button.addEventListener('click', () => {
    state.points = PRESETS[button.dataset.preset](seeded(7));
    refresh();
  });
});

document.getElementById('clear').addEventListener('click', () => {
  state.points = [];
  refresh();
});

// Keys 1 to 3 pick the class to draw with.
window.addEventListener('keydown', (event) => {
  const n = Number(event.key);
  if (n >= 1 && n <= COLORS.length && event.target.tagName !== 'INPUT') {
    state.active = n - 1;
    syncClasses();
  }
});

syncClasses();
refresh();
