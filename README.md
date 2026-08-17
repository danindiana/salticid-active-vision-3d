# Salticid Active Vision 3D Graph

**An evidence-aware WebGL2 graph of jumping-spider visual anatomy, active
vision, and a deliberately separated computational/hardware synthesis.**

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Node](https://img.shields.io/badge/node-%3E%3D22.13.0-339933?logo=node.js&logoColor=white)](package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)](tsconfig.json)
[![React](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)](https://react.dev)
[![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=next.js&logoColor=white)](https://nextjs.org)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)](https://vite.dev)
[![WebGL2](https://img.shields.io/badge/Rendering-WebGL2-990000?logo=webgl&logoColor=white)](https://developer.mozilla.org/en-US/docs/Web/API/WebGL2RenderingContext)
[![Cloudflare Workers](https://img.shields.io/badge/Runtime-Cloudflare%20Workers-F38020?logo=cloudflare&logoColor=white)](https://workers.cloudflare.com)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](https://github.com/danindiana/salticid-active-vision-3d/pulls)

![Salticid Active Vision 3D Graph — default view](docs/media/hero.jpg)

---

## What this is

Jumping spiders (Salticidae) have one of the strangest visual systems in the
animal kingdom: four pairs of eyes, only one movable pair, and a brain that
turns that split sensor array into precise, deliberate hunting behavior. This
project renders the anatomy, the behavioral loop it produces, and a
*speculative* computational/hardware analogy of that loop — as one interactive
3D graph, with the three categories kept strictly, visually separate.

That separation is the entire point of the project. Every node and edge is
tagged with an **evidence level** — `observed`, `inferred`, or `synthesis` —
and every claim keeps its confidence score and (where one exists) its primary
citation. Nothing here silently promotes a hypothesis to a fact, and no
biological claim is implied by the computational-hardware layer.

## Table of contents

- [Reading the graph](#reading-the-graph)
- [Rendering controls](#rendering-controls)
- [Quick start](#quick-start)
- [Scripts](#scripts)
- [Project structure](#project-structure)
- [Architecture notes](#architecture-notes)
- [Deliberate limitations](#deliberate-limitations)
- [Testing](#testing)
- [Roadmap](#roadmap)
- [References](#references)
- [License](#license)

## Reading the graph

The renderer uses **fixed semantic coordinates**, not a force-directed layout.
Position is meaning:

| Axis | Meaning |
|---|---|
| **X** | sensory periphery → integration → action |
| **Y** | eye / behavioral channel |
| **Z** | `0` observed anatomy · `2.6` behavior/function · `5.2` computational synthesis |

A vertical `implements` edge always means *"modeled by,"* never a biological
projection. `projects_to`, `modulates`, and `implements` are deliberately kept
distinct edge kinds — they represent anatomy, functional influence, and
computational analogy respectively, and collapsing them would erase the
evidence boundary the whole project exists to preserve. See
[`docs/SCHEMA.md`](docs/SCHEMA.md) for the full node/edge schema, or
[`docs/ASCII_GRAPH.md`](docs/ASCII_GRAPH.md) for a plain-text rendering of the
same graph — handy for reading the structure without a browser.

**Controls:** drag to orbit, scroll to zoom, hover to identify a node, click
to inspect its scope and primary references. The left panel filters by
semantic plane (anatomy / behavior / model) and by evidence status
(observed / inferred / synthesis) independently. **Export JSON** downloads the
typed graph exactly as rendered.

## Rendering controls

A **Rendering** panel in the left sidebar exposes live tuning over the WebGL2
point-sprite renderer:

| Control | Range | Effect |
|---|---|---|
| **Node size** | 0.5×–2.5× | Scales every node's point-sprite |
| **Node crispness** | 0–1 | Blends the fragment shader's soft-glow falloff toward a hard-edged disc |
| **Edge opacity** | 0.1–1 | Alpha for causal edges (the static reference grid stays fixed) |
| **Layout spacing** | 0.5×–2.5× | Spreads nodes apart on X/Y only — **Z is never touched**, since it encodes the anatomy/behavior/model planes |

All four are held in a ref that the render loop reads every frame, so dragging
a slider retunes the scene in real time without recompiling the shader
program or tearing down the WebGL context. A **Reset rendering** button
restores the defaults.

## Quick start

```bash
npm run install:ci   # one bounded, integrity-verified npm ci — see below
npm run dev -- --host 0.0.0.0
```

### Prerequisites

- Node.js `>=22.13.0`
- Linux with `flock`, `curl`, and GNU `timeout`

### Isolated install

`install:ci` (→ [`scripts/install-ci.sh`](scripts/install-ci.sh)) is a single,
non-retrying `npm ci`. It:

- redirects `HOME`, the npm cache, `XDG_CONFIG_HOME`, and `TMPDIR` into a
  project-local `.sites-runtime/` directory (via
  [`scripts/sites-env.sh`](scripts/sites-env.sh)) so the install never touches
  your global npm/Node state;
- refuses to run if another install is already in flight for this checkout
  (`flock` + a `/proc` scan for a concurrent `npm ci`);
- preflights and SHA-256-verifies the locked `vinext` tarball from
  `package-lock.json` before installing;
- is bounded by `timeout` (override with `SITES_INSTALL_TIMEOUT` /
  `SITES_INSTALL_KILL_AFTER`) and never auto-retries.

npm 12's `allowScripts` gate gets pre-approved in `package.json` for the
native-binary postinstall scripts this stack legitimately needs (`esbuild`,
`sharp`, `workerd`, `unrs-resolver`) — nothing else runs arbitrary install
scripts.

## Scripts

| Command | Does |
|---|---|
| `npm run install:ci` | The one bounded, verified `npm ci` (see above) |
| `npm run dev` | Start the Vite/vinext development server |
| `npm run build` | Build and validate the deployable Worker artifact |
| `npm run start` | Start the built vinext/Cloudflare Workers app |
| `npm test` | Unit-tests the source model → builds → verifies rendered preview metadata |
| `npm run lint` | ESLint over the whole project |
| `npm run validate:artifact` | Re-check an existing build's manifest and ESM `default.fetch` export |
| `npm run db:generate` | Generate Drizzle migrations (only relevant if you wire up the optional D1 example) |

## Project structure

```
app/
  salticid-graph.tsx   the entire renderer: camera math, shaders, GUI, picking
  graph-data.ts        the typed graph — nodes, edges, citations (edit this to extend the model)
  layout.tsx, page.tsx Next.js app shell
  globals.css          panel/control/HUD styling
docs/
  AGENT_HANDOFF.md      verification checklist + scale-up / Cosmograph migration notes
  SCHEMA.md             node/edge schema and axis semantics
  REFERENCES.md         primary literature backing the "observed" claims
worker/index.ts         Cloudflare Worker entry
db/, drizzle/, examples/d1/   optional, currently-unused D1 example surface
scripts/                 install/build/lint sandboxing (see Quick start)
tests/                   source-model + rendered-HTML checks
```

## Architecture notes

The renderer is a single WebGL2 program: node points are drawn as
`gl.POINTS` sprites (fragment-shader circle with a tunable soft/hard edge —
see [Rendering controls](#rendering-controls)), edges as `gl.LINES`, all from
one shared VAO/buffer rebuilt each frame from small typed arrays. Camera is a
hand-rolled orbit/perspective matrix (no third-party 3D library). Picking is
CPU-side: each frame's screen-space projections are cached and the nearest
node within a pixel radius is returned on move/click. A `<canvas>` 2D
fallback renders the same scene if WebGL2 is unavailable.

This is intentionally the small-graph architecture, not the million-node one.
[`docs/AGENT_HANDOFF.md`](docs/AGENT_HANDOFF.md) lays out what changes at
scale — static buffers with dirty flags, a separate dynamic buffer for the
activity-pulse animation, an offscreen color-ID framebuffer for GPU picking,
level-of-detail aggregation, screen-space label culling, and instanced
arrowheads — none of which this seed graph (27 nodes, 39 edges) needs yet.

## Deliberate limitations

- Straight edge segments; no bundling or arrowheads yet.
- CPU screen-space picking is sized for this small seed graph, not for scale.
- The activity pulse animation is illustrative, not a biological timing model.
- Confidence values are editorial metadata, not calibrated probabilities.
- The hardware-mapping layer (`plane: "model"`, evidence `synthesis`) is
  explicitly speculative and visually segregated at `z = 5.2` — it is not a
  claim about spider neuroanatomy.

## Testing

```bash
npm test
```

Runs, in order: a unit test asserting the source model preserves the PME
first-order-pathway exception and the observed/inferred/synthesis evidence
separation ([`tests/source-model.test.mjs`](tests/source-model.test.mjs)); a
full production build; and a test that the built artifact renders correct
development-preview metadata
([`tests/rendered-html.test.mjs`](tests/rendered-html.test.mjs)).

## Roadmap

From [`docs/AGENT_HANDOFF.md`](docs/AGENT_HANDOFF.md):

- Migrate to Cosmograph for the point/edge rendering core, converting
  positions/colors/sizes/source-target indices to packed arrays while
  **preserving supplied Z coordinates** — no global force simulation may be
  allowed to redefine the epistemic planes.
- Scale-up benchmark at 1k/10k/100k/1M synthetic elements: frame time, GPU
  memory, JS heap, draw calls.
- GPU-based picking via an offscreen color-ID framebuffer once CPU picking
  stops being sufficient.

## References

Primary literature backing every `observed` node — full list in
[`docs/REFERENCES.md`](docs/REFERENCES.md):

- Land, M. F. (1969). *Movements of the Retinae of Jumping Spiders.* JEB 51:471–493.
- Jakob, E. M. et al. (2018). *Lateral eyes direct principal eyes as jumping spiders track objects.* Current Biology 28:R1092–R1093.
- Steinhoff, P. O. M. et al. (2020). *Visual pathways in the brain of the jumping spider Marpissa muscosa.* JCN 528:1883–1902.
- Bruce, M. et al. (2021). *Attention and distraction in the modular visual system of a jumping spider.* JEB 224:jeb231035.
- Rößler, D. C. et al. (2022). *Regularly occurring bouts of retinal movements suggest an REM sleep–like state.* PNAS 119:e2204754119.
- Steck, M. et al. (2024). *Opsin localization suggests possibility for color sensitivity in jumping spider secondary eyes.* Vision Research.
- Dorkenwald, S. et al. (2024). *Neuronal wiring diagram of an adult brain.* Nature.
- Nern, A. et al. (2025). *Connectome-driven neural inventory of a complete visual system.* Nature.

The two connectomics papers (Dorkenwald, Nern) are fly-brain methodological
benchmarks cited for technique, not evidence of a synapse-resolved spider
connectome — no such dataset currently exists for Salticidae.

## Underlying application shell

Built on a full-stack starter running on
[vinext](https://github.com/cloudflare/vinext), targeting Cloudflare Workers,
with optional D1 and Drizzle support (currently unused — `db/schema.ts`
starts empty).

## License

[MIT](LICENSE) © 2026 danindiana
