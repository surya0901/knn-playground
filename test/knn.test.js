import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classify, leaveOneOut, nearest, sweepK, METRICS } from '../src/knn.js';
import { PRESETS, seeded } from '../src/datasets.js';

const p = (x, y, label) => ({ x, y, label });

test('distance metrics', () => {
  assert.equal(METRICS.euclidean(p(0, 0), p(3, 4)), 5);
  assert.equal(METRICS.manhattan(p(0, 0), p(3, 4)), 7);
});

test('nearest returns k points, closest first', () => {
  const points = [p(5, 0, 'far'), p(1, 0, 'near'), p(2, 0, 'mid')];
  const found = nearest(points, p(0, 0), 2);
  assert.deepEqual(found.map((n) => n.point.label), ['near', 'mid']);
});

test('k larger than the dataset uses every point', () => {
  assert.equal(nearest([p(0, 0, 'a'), p(1, 1, 'b')], p(0, 0), 10).length, 2);
});

test('majority vote wins', () => {
  const points = [p(0.1, 0, 'a'), p(0.2, 0, 'b'), p(0.3, 0, 'b')];
  assert.equal(classify(points, p(0, 0), { k: 3 }).label, 'b');
  assert.equal(classify(points, p(0, 0), { k: 1 }).label, 'a');
});

test('distance weighting lets one close neighbour beat two far ones', () => {
  const points = [p(0.01, 0, 'a'), p(0.9, 0, 'b'), p(1, 0, 'b')];
  assert.equal(classify(points, p(0, 0), { k: 3 }).label, 'b');
  assert.equal(classify(points, p(0, 0), { k: 3, weighted: true }).label, 'a');
});

test('a tied vote goes to the label of the closest neighbour', () => {
  const points = [p(0.1, 0, 'a'), p(0.2, 0, 'b')];
  assert.equal(classify(points, p(0, 0), { k: 2 }).label, 'a');
});

test('a query on top of a training point does not divide by zero', () => {
  const result = classify([p(0, 0, 'a'), p(1, 1, 'b')], p(0, 0), { k: 2, weighted: true });
  assert.equal(result.label, 'a');
  assert.ok(Number.isFinite(result.votes.get('a')));
});

test('the metric changes who the neighbours are', () => {
  // From the origin: (0.5, 0.5) is closer in a straight line, (0.75, 0) is closer by city blocks.
  const points = [p(0.5, 0.5, 'diagonal'), p(0.75, 0, 'axis')];
  assert.equal(classify(points, p(0, 0), { k: 1, metric: 'euclidean' }).label, 'diagonal');
  assert.equal(classify(points, p(0, 0), { k: 1, metric: 'manhattan' }).label, 'axis');
});

test('empty dataset and unknown metric', () => {
  assert.equal(classify([], p(0, 0)), null);
  assert.throws(() => nearest([p(0, 0, 'a')], p(0, 0), 1, 'cosine'), /unknown metric/);
});

test('leave-one-out is perfect on well separated clusters', () => {
  const points = [p(0, 0, 'a'), p(0.1, 0, 'a'), p(0, 0.1, 'a'), p(5, 5, 'b'), p(5.1, 5, 'b'), p(5, 5.1, 'b')];
  assert.equal(leaveOneOut(points, { k: 1 }), 1);
});

test('leave-one-out never lets a point vote for itself', () => {
  // Alternating labels on a line: each point's nearest other point has the opposite label.
  const points = [p(0, 0, 'a'), p(1, 0, 'b'), p(2, 0, 'a'), p(3, 0, 'b')];
  assert.equal(leaveOneOut(points, { k: 1 }), 0);
});

test('sweep skips k values the dataset cannot support', () => {
  const points = [p(0, 0, 'a'), p(1, 0, 'a'), p(5, 0, 'b'), p(6, 0, 'b')];
  assert.deepEqual(sweepK(points, [1, 3, 5, 7]).map((r) => r.k), [1, 3]);
});

test('presets are reproducible and stay inside the plane', () => {
  for (const [name, make] of Object.entries(PRESETS)) {
    const a = make(seeded(7));
    const b = make(seeded(7));
    assert.deepEqual(a, b, name);
    assert.ok(a.every((pt) => pt.x > 0 && pt.x < 1 && pt.y > 0 && pt.y < 1), name);
  }
});

test('k=1 on the rings preset beats a large k, which blurs the inner cluster', () => {
  const points = PRESETS.rings(seeded(7));
  assert.ok(leaveOneOut(points, { k: 1 }) > leaveOneOut(points, { k: 75 }));
});
