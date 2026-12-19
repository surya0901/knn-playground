# Notes

## The algorithm

KNN has no training phase. To classify a new point, measure its distance to every labelled point, take the k closest, and let them vote. The whole model is the dataset.

That makes prediction cost O(n) distance calculations per query (plus a sort here, so O(n log n)), which is the opposite of most models: free to train, expensive to use.

## Choosing k

Small k follows the data closely. At k=1 every training point is classified correctly by definition, and a single mislabelled point carves out its own island. Large k averages over more neighbours, which smooths out noise but also smooths out real structure. In the extreme, k = n predicts the majority class everywhere.

Odd k avoids ties when there are two classes. With three classes ties still happen (2, 2, 1 with k=5), so there has to be a rule.

## Tie breaking

When two labels have the same vote total, the label of the single closest neighbour among them wins. The neighbours are already sorted by distance, so this is the first neighbour whose label has the top score. It is deterministic, which matters: a random tie break would make the decision regions flicker on every redraw.

## Weighted voting

With weighting on, a neighbour at distance d contributes 1/d instead of 1. A point very close to the query counts for much more than one that only just made it into the top k. This makes the result less sensitive to the choice of k.

A query that lands exactly on a training point has d = 0. The code adds 1e-9 to the distance, so that neighbour gets an enormous but finite weight and wins the vote, which is the behaviour you want.

## Measuring accuracy without a test set

The accuracy figure is leave-one-out cross-validation. For each point: remove it, classify it using everything else, check the answer. The score is the fraction correct.

Why not just classify the training points directly? Because each point would be its own nearest neighbour at distance 0, so k=1 would always score 100 percent and tell you nothing. Leaving the point out is what makes the number honest. There is a test for this: four alternating points on a line score 0 percent at k=1, which could not happen if points could vote for themselves.

Leave-one-out is O(n²) classifications. Fine for a few hundred points, far too slow for real datasets, where you would use k-fold with k around 5 or 10.

## Distance metrics

Euclidean is straight line distance. Manhattan is the sum of the horizontal and vertical differences. They disagree about what "near" means along diagonals, and one of the tests pins down a case where they pick different neighbours.

Both assume the axes are on the same scale. Here both run 0 to 1, so it works. On real data, a feature measured in thousands would drown out one measured in fractions unless you normalise first. That is the most common way KNN goes wrong in practice.

## Drawing the regions

The plane is 720 by 540 pixels. Classifying every pixel would be about 390,000 queries per redraw. Instead the regions are computed on a grid of 6px cells (10,800 queries) into a small offscreen canvas, which is then scaled up with smoothing off.

That offscreen canvas is only repainted when the points or settings change. Moving the mouse just redraws the cached image, the points and the neighbour lines, so hovering stays smooth.

Shading opacity tracks how lopsided the vote was. A 5 to 0 region is solid, a 3 to 2 region is faint. It shows where the model is unsure without adding another control.

## Reproducible sample data

`Math.random` cannot be seeded, so the presets use a small seeded generator (mulberry32) and Box-Muller for normally distributed noise. The same preset gives the same points every time, which means the tests can assert on them.

## Where it gets slow

Every query scans every point. With a few hundred points a full repaint takes around 0.3 seconds, which is noticeable when dragging the slider. The standard fix is a spatial index, usually a k-d tree, which answers nearest neighbour queries in roughly O(log n) in low dimensions. It stops helping as dimensions grow (the curse of dimensionality), which is why high dimensional search uses approximate methods instead.
