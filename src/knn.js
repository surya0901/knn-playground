// k-nearest neighbours, written out by hand. No training step: the "model" is
// the list of labelled points, and all the work happens at query time.
//
// A point is { x, y, label }. Coordinates are expected in the same units on
// both axes (the app uses 0..1), otherwise one axis dominates the distance.

export const METRICS = {
  euclidean: (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  manhattan: (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y),
};

// The k closest points to `query`, nearest first, each with its distance.
export function nearest(points, query, k, metric = 'euclidean') {
  const dist = METRICS[metric];
  if (!dist) throw new Error(`unknown metric: ${metric}`);

  return points
    .map((point) => ({ point, d: dist(point, query) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, Math.max(1, k));
}

// Vote among the k nearest. With `weighted`, each neighbour's vote counts
// 1/distance, so a close neighbour outweighs several far ones.
export function classify(points, query, { k = 3, metric = 'euclidean', weighted = false } = {}) {
  if (points.length === 0) return null;

  const neighbours = nearest(points, query, k, metric);
  const votes = new Map();
  for (const { point, d } of neighbours) {
    // A query sitting exactly on a training point would divide by zero.
    const weight = weighted ? 1 / (d + 1e-9) : 1;
    votes.set(point.label, (votes.get(point.label) ?? 0) + weight);
  }

  // Ties go to whichever tied label has the single closest neighbour.
  // neighbours is sorted by distance, so the first match wins.
  const top = Math.max(...votes.values());
  const label = neighbours.find(({ point }) => votes.get(point.label) === top).point.label;

  return { label, votes, neighbours };
}

// Leave-one-out cross-validation: classify every point using all the others
// and report the share it gets right. Costs O(n^2) distance calls, which is
// fine for the few hundred points this app deals with.
export function leaveOneOut(points, options) {
  if (points.length < 2) return null;

  let correct = 0;
  for (let i = 0; i < points.length; i++) {
    const rest = points.slice(0, i).concat(points.slice(i + 1));
    if (classify(rest, points[i], options).label === points[i].label) correct++;
  }
  return correct / points.length;
}

// Accuracy for each k in `candidates`, so the UI can chart it.
export function sweepK(points, candidates, options = {}) {
  return candidates
    .filter((k) => k < points.length)
    .map((k) => ({ k, accuracy: leaveOneOut(points, { ...options, k }) }));
}
