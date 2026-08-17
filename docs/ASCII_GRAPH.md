# Salticid Active Vision: ASCII Causal Graph

```text
  X AXIS:  SENSORY INPUT -------------------> INTEGRATION -------------------> ACTION
  Z AXIS:  ANATOMY ------------------------> ACTIVE VISION -----------------> MODEL


========================================================================================
 COMPUTATIONAL MODEL                         [SYNTHESIS / ANALOGY, NOT ANATOMY]
========================================================================================

  +----------------+    +-----------------+    +----------------+    +------------------+
  | EVENT DETECTOR |--->| STATE-DEPENDENT |--->| ACTIVE SAMPLER |--->| EVIDENCE         |
  |                |    | GATE            |    |                |    | ACCUMULATOR      |
  +----------------+    +-----------------+    +----------------+    +------------------+
          ^                      ^                     ^                       |
          |                      |                     |                       v
          |                +-----+---------------------+             +----------------+
          |                |       RECURRENT CONTROL                 | POLICY STATE   |
          +----------------+<----------------------------------------+                |
                                                                   +----------------+
                                                                            |
                                                                            |  . . . . . .
                                                                            v             .
                                                                   +------------------+    .
                                                                   | BLACKHOLE        |<....
                                                                   | SUBSTRATE        |
                                                                   | (SPECULATIVE)    |
                                                                   +------------------+

                :                     :                    :                  :
                : modeled by          : modeled by         : modeled by       : modeled by
                v                     v                    v                  v

========================================================================================
 ACTIVE VISION                                 [RECURRENT SENSORIMOTOR LOOP]
========================================================================================

  +----------------------+       +----------------+       +----------------+
  | WIDE-FIELD MONITORING|------>| ATTENTION GATE |------>| AME SACCADE    |
  | fixed ALE + PLE      |       | flexible       |       | gaze redirect  |
  +----------------------+       +----------------+       +----------------+
            ^                            |                  /             \
            |                            |                 v               v
            | gate closes               |        +----------------+ +----------------+
            +----------------------------+        | SCAN           | | TRACK          |
                                                  | translate +    | | closed-loop    |
  +----------------------+                        | rotate AME     | | pursuit        |
  | SPONTANEOUS AME      |                        +----------------+ +----------------+
  | ACTIVITY             |                                \              /
  | principal retina only|                                 v            v
  +----------------------+                            +----------------------+
                                                      | EVIDENCE             |
                                                      | ACCUMULATION         |
                                                      | continuous, partial  |
                                                      +----------------------+
                                                         ^              |
                       partial evidence reshapes scan ----+              v
                                                                   +----------------+
                       commitment modulates tracking <--------------| ACT /          |
                                                                   | RE-OBSERVE     |
                                                                   +----------------+
                                                                          |
                                                                          |
                          movement changes sensory input                   |
            +-------------------------------------------------------------+
            |
            v
  +----------------------+
  | WIDE-FIELD MONITORING|
  +----------------------+

  IMPORTANT:
    ALE and PLE are fixed secondary eyes used for wide-field monitoring.
    Spontaneous retinal motion, saccades, scanning, and tracking belong to AME.


========================================================================================
 ANATOMY                                      [PATHWAY-LEVEL OBSERVATIONS]
========================================================================================

  PRINCIPAL-EYE CHANNEL

  +----------+       +-------------+       +--------------+       +---------------+
  | AME      |------>| AME LAMINA  |------>| AME MEDULLA  |------>| ARCUATE BODY  |
  | movable  |       | first-order |       | second-order |       | higher center |
  +----------+       +-------------+       +--------------+       +---------------+
                                                                          |
                                                                          v
                                                                  +---------------+
                                                                  | MOTOR OUTPUT  |
                                                                  +---------------+

  ANTERIOR-LATERAL CHANNEL

  +----------+       +-------------+       +--------------+       +-----------------+
  | ALE      |------>| ALE LAMINA  |------>| ALE MEDULLA  |------>| MUSHROOM BODIES |
  | fixed    |       | first-order |       | second-order |       | paired centers  |
  +----------+       +-------------+       +--------------+       +-----------------+
                                                                          |
                                                                          v
                                                                  +---------------+
                                                                  | MOTOR OUTPUT  |
                                                                  +---------------+

  POSTERIOR-LATERAL CHANNEL

  +----------+       +-------------+       +--------------+       +-----------------+
  | PLE      |------>| PLE LAMINA  |------>| PLE MEDULLA  |------>| MUSHROOM BODIES |
  | fixed    |       | first-order |       | second-order |       | paired centers  |
  +----------+       +-------------+       +--------------+       +-----------------+

  PME EXCEPTION IN MARPISSA MUSCOSA

  +----------+       +-------------------------+                    +---------------+
  | PME      |------>| FIRST-ORDER PROJECTION  |===================>| ARCUATE BODY  |
  +----------+       +-------------------------+   BYPASSES          +---------------+
                                                  SECOND-ORDER
                                                  NEUROPIL


========================================================================================
 CROSS-PLANE ALIGNMENT
========================================================================================

  ALE + PLE ---------> WIDE-FIELD MONITORING ---------> EVENT DETECTOR
  AME ----------------> SPONTANEOUS AME ACTIVITY
  AME ----------------> SACCADE / SCAN / TRACK --------> ACTIVE SAMPLER
  ATTENTION EFFECT ----> FLEXIBLE ATTENTION GATE ------> STATE-DEPENDENT GATE
  PARTIAL OBSERVATION -> EVIDENCE ACCUMULATION --------> EVIDENCE ACCUMULATOR
  MOTOR CONSEQUENCES --> ACT / RE-OBSERVE -------------> POLICY STATE


========================================================================================
 EDGE KEY
========================================================================================

  ------>   observed anatomical projection or experimentally grounded direction
  - - -->   inferred functional influence
  <----->   recurrent influence / closed sensorimotor loop
  .......   computational or hardware implementation analogy
  ======>   exceptional PME pathway bypassing the ordinary second-order stage

  Epistemic rule:

      anatomical connectivity != functional influence != computational analogy

  Connectome note:

      This is a pathway-level graph, not a synapse-resolved spider connectome.
```

## Atomic node list

| Plane | Nodes |
|---|---|
| Anatomy | AME; ALE; PLE; PME; AME Lamina; ALE Lamina; PLE Lamina; AME Medulla; ALE Medulla; PLE Medulla; Arcuate Body; Mushroom Bodies; Motor Output |
| Active vision | Wide-Field Monitoring; Spontaneous AME Activity; Attention Gate; AME Saccade; Scan; Track; Evidence Accumulation; Act / Re-Observe |
| Computational model | Event Detector; State-Dependent Gate; Active Sampler; Evidence Accumulator; Policy State; Blackhole Substrate |

## Interpretation

Read left-to-right for sensory-to-action flow and bottom-to-top for increasing abstraction. Feedback edges make the active-vision layer recurrent rather than a one-pass OODA pipeline. Vertical mappings indicate modeling relationships, not biological projections.
