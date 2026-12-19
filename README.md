# KNN playground

**[Live demo](https://surya0901.github.io/knn-playground/)**

A k-nearest neighbours classifier you can poke at. Drop points on a plane, and the background shades in with what the model would predict everywhere. Change k, the distance metric or the voting rule and watch the boundary move.

![Three clusters with shaded decision regions](docs/blobs.png)

The classifier is about 60 lines in [`src/knn.js`](src/knn.js) with no libraries. It grew out of the [Codédex KNN tutorial](https://www.codedex.io/projects/build-a-k-nearest-neighbor-model-with-p5js), which uses p5.js and stops at classifying a single point. This version drops p5 for plain canvas and adds the parts that make KNN worth looking at: decision regions, a second metric, weighted votes and cross-validated accuracy.

## Run it

It is a static page, but it uses ES modules, so it needs to be served rather than opened from disk.

```
npm start        # python3 -m http.server 8080
npm test
```

## Things to try

- Load **Moons** and drag k from 1 to 25. At k=1 the boundary hugs every point. By 25 it has smoothed into something close to a straight line and accuracy drops. That is the bias and variance tradeoff in one slider.
- Load **Rings**, set k high, then turn on distance weighting. The inner cluster comes back, because nearby points now outvote the larger ring around them.
- Switch to Manhattan distance and look at the boundary corners. Regions get diamond shaped edges.
- Hover anywhere. The lines show exactly which points voted and the readout shows the tally. Ties go to the closest neighbour.

![Two crescents at k=1](docs/moons.png)

## Layout

```
src/knn.js        nearest, classify, leaveOneOut, sweepK
src/datasets.js   seeded sample data: blobs, moons, rings
src/app.js        canvas drawing and controls
test/             node:test, no dependencies
```

`knn.js` and `datasets.js` know nothing about the DOM, which is why the tests can import them directly in Node.

[NOTES.md](NOTES.md) covers how the accuracy number is computed, how ties and zero distances are handled, and where this would get slow.
