# Graph schema

| Axis | Meaning |
|---|---|
| X | sensory periphery → integration → action |
| Y | eye channel or behavioral branch |
| Z | anatomy `0` → behavior/function `2.6` → model/hardware `5.2` |

Nodes contain `id`, `label`, `kind`, `plane`, `evidence`, `position`, `color`,
`size`, `description`, `confidence`, and optional `species` and `citations`.

Edges contain `source`, `target`, `kind`, `evidence`, `directed`, and optional
`recurrent` and `label`. Edge kinds are `projects_to`, `detects`, `redirects`,
`modulates`, `hypothesizes`, and `implements`.

Never collapse `projects_to`, `modulates`, and `implements`: they represent
anatomy, functional influence, and computational analogy respectively.
