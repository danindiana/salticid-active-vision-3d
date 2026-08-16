# Local hardware agent handoff

## Objective

Build, benchmark, and extend the evidence-aware 3D graph without erasing the
distinction between observed anatomy, inferred function, and computational
synthesis.

## First verification pass

1. Run `npm ci`, `npm test`, `npm run lint`, and `npm run build`.
2. Confirm WebGL2 initializes on the target browser/GPU.
3. Inspect PME → arcuate body: it must bypass a second-order neuropil.
4. Confirm “spontaneous activity” belongs to AME retinal movement, while
   ALE/PLE perform fixed-eye wide-field monitoring.
5. Confirm filtering `synthesis` removes model/hardware claims.
6. Confirm inspector links open primary references.

## Scale-up benchmark

Record frame time, GPU memory, JS heap, draw calls, nodes, and edges at
1k/10k/100k/1M synthetic elements. Before scaling:

- allocate static node/edge buffers once and introduce dirty flags;
- place animation pulses in a separate dynamic buffer;
- use an offscreen color-ID framebuffer for GPU picking;
- add level-of-detail aggregation and neighborhood-only provenance;
- cull labels in screen space;
- add instanced arrowheads or shader-based directed-edge marks.

The seed implementation rebuilds small typed arrays each frame because the
graph is tiny. That choice is explicit, not the million-node architecture.

## Cosmograph migration

Keep `app/graph-data.ts` authoritative. Convert positions, colors, sizes, and
source/target indices to packed arrays. Preserve supplied Z coordinates instead
of allowing global force simulation to redefine epistemic planes. Local force
simulation may be useful inside expanded evidence clusters.

## Deliberate limitations

- Straight segments; no bundling or arrowheads yet.
- CPU screen-space picking is intended for the small seed graph.
- The activity pulse is illustrative, not a biological timing model.
- Confidence values are editorial metadata, not calibrated probabilities.
- Hardware mapping is speculative and visually segregated.
