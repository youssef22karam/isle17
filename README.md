# Isle — Tropical Archipelago Explorer

An endless procedural archipelago rendered entirely with WebGPU (React + Vite + Tailwind shell, single-file build):
Tidewater's sea, boat, sky and lighting over island29's islands, with lakes, rivers and wetlands you can dive into.

```
npm install
npm run build        # -> dist/index.html (everything inlined)
```

Sources over 30 KB are mirrored as byte parts in `<file>.parts/` (`node tools/split.mjs` after editing a whole file,
`node tools/reassemble.mjs` to rebuild the wholes from the parts).

## What this revision changed

### Flora: every island is planted, by environment

`src/isle/flora/` covers the islands with the plant library of [tree2](https://github.com/youssef22karam/tree2), used
exactly as authored — its geometry builder (`builder.js`), every tree and plant generator (`species.js`: broadleaf in
four palettes, coconut palm, tree fern, tropical banana, mangrove, bald cypress with Spanish moss, dead snag, leafy /
flowering / elephant-ear shrubs, sedge, reed stands with cattails, lily pads with lotus blooms, calamites, cypress knees,
fallen logs, mossy rocks, wildflowers), its painted leaf atlas (`atlas.js`) and its GPU grass tufts.

What grows where (`Flora.js`) is read from the island at virtual coordinates — so a place grows the same plants every
time, across floating-origin shifts — from the very masks the ground is painted with (beach sand, bare rock, slope) and
island29's hydrology (lakes, rivers, channels, swamps, estuaries, distance to the sea, boat channels):

| environment | plants |
| --- | --- |
| beach strand | coconut palms in groves **leaning out over the sand toward the sea**, beach-grass tussocks, flowering shrubs at the back of the sand |
| coastal lowland | coconut groves, bananas in clearings, shrubs, wildflower meadows |
| rainforest hills | closed broadleaf canopy (now and then a flame tree), tree ferns in humid hollows, elephant ears, shrubs, fallen logs, mossy rocks, emergent palms |
| high slopes | cloud forest: tree ferns under thinner, smaller broadleaf |
| rivers and lakes | reeds and cattails at the waterline, sedge banks, tree ferns, bananas, calamites, lily pads |
| swamps | bald cypress with Spanish moss, cypress knees, calamites groves, dead snags, dense sedge, reeds, elephant ears, lilies — boat channels left open |
| estuaries | mangroves on stilt roots standing in the water |

Rendering (`FloraMaterial.js`): one instanced layer per species variant and level of detail (tree2's own fine and
coarse models), streamed in 32 m cells, view-culled per pass with `engine/CellCull.js`, shadows in every cascade (the
coarse twin carries the near plants into the far cascade), tree2's wind (height-weighted sway, travelling gusts, leaf
flutter) driven by the scene's wind, alpha-tested leaf cards with foliage translucency, all lit by the scene's own
lighting. Plants shrink away at the end of their range and thin out in the haze; the grass is two GPU-rooted wrapped
grids that follow the eye and read the ground's own masks (no grass on sand, rock or under water). Draw distances,
density and budgets scale with the Quality tier.

## Earlier revision

### Triangles: far fewer, same picture

Every instanced detail layer (the rocks on land, and the kelp / reeds / stones under fresh water) used to be drawn
whole — the full disc round the camera — in the main view and then again in every shadow cascade. Most of those
triangles were clipped after their vertex work was done.

`src/isle/engine/CellCull.js` now writes each layer's instance buffer cell by cell in *sector order* (by bearing
from the eye) and every pass draws only the runs of cells whose bounds meet **that pass's own frustum**:

| pass | drawn before | drawn now |
| --- | --- | --- |
| main view, landscape | 100 % of the disc | ~28–34 % |
| main view, portrait phone | 100 % | ~11–16 % |
| shadow cascade 0 (near, every frame) | every near caster | ~4 % of them |
| shadow cascade 1 (every 2nd frame) | every near caster | ~27 % |
| shadow cascade 2 (every 4th frame) | every near caster, full detail | far-LOD stand-ins (about 1/8 of the triangles) |

Nothing visible is dropped: a cell's bounds hold every instance at its largest scale and full geometric reach.
Densities, draw distances, LOD distances and capacities are untouched,
and the water is not involved at all.

Also: the ground is drawn *after* what stands on it (early depth rejection instead of shading hidden terrain), the HUD
only touches the DOM when something changed, and the always-visible controls no longer blur the canvas behind them.

The menu (☰) shows a live `triangles · draws / frame` read-out under **Quality**.

### Shadows: cheaper, cleaner

* Near cascade: contact-hardening filter in 5 depth loads + 8 bilinear comparisons (was 9 + 12 unfiltered loads), with
  a fixed dither — the old per-frame noise expected a temporal resolve this build does not have, and boiled.
* Other cascades and the water: a 3×3 tent filter in 4 bilinear comparisons (was 5 rotated taps): no noise.
* High tier shadow map 2048 → 1536.

### Water surface

* **Swamp algae** rewritten: an exact integer-lattice noise (the old `fract(sin(dot()))` hash broke into hard squares
  on phone GPUs), domain-warped mats that gather along the banks, clumpy feathered fringes, and every scale filtered
  by the pixel's footprint so distant water no longer shimmers into dashes. Covers roughly a quarter less water.
* **No clouds in water reflections** (`skyReflectionRadiance`); the land still reflects.

### Fresh water

* Kelp and weed blades are a clearer green-gold in lakes, rivers and wetlands, with more light through the blade.

### Interface

* Full-screen button in the top-right rail (key `F`); controls respect the safe area.
* The boat prompt ("board / take the helm / leave") is a small chip over the right-hand controls and the speed gauge a
  slim strip at the top, instead of a stack across the middle of the view.

## Checks that run without a GPU

```
node tools/test-cull-views.mjs        # culler vs the engine's own cameras: nothing in view is left undrawn
node tools/test-cull-freshwater.mjs   # freshwater growth buffers hold exactly what the original loop put there
node tools/algae-preview.mjs out.png  # renders the algae pattern (exact port of the WGSL) for tuning
```
