# Rubik's Cube solver — make.fun entry

Kociemba two-phase solver, written from scratch for the
`rubiks-cube-solver-01-run-20261206` bounty. One program, `main.ts`, answers
all 10 cubes of a set in a single run (Node 22, no dependencies, no network,
no clock reads).

## How it works

- **Cubie model** (`solver.mjs`): the 18 face turns, a facelet parser for
  Kociemba's 54-letter strings, and cube inversion.
- **Coordinates**: corner twist (2,187), edge flip (2,048), UD-slice (495),
  corner permutation (40,320), UD-edge permutation (40,320) and slice-edge
  permutation (24). Move tables and pruning tables are built at run time by
  breadth-first search (no tables shipped).
- **Search**: iterative-deepening two-phase search — phase 1 to the subgroup
  `<U, D, R2, F2, L2, B2>`, then phase 2 inside the moves left — keeping the
  shortest solution found within a fixed node budget (10,000,000 nodes per
  direction). The search counts nodes, never the clock, so two runs answer
  byte for byte the same.
- **Forward + inverse**: the search runs on the cube and on its inverse (the
  inverse's solution, inverted, solves the cube through a different two-phase
  decomposition); the shorter verified answer wins.

## Local results (practice set, kit's own grader)

- Score **698,131** (house baseline two-phase 1.0.0: 585,405) — 10/10 answered,
  passed.
- Mean solution length 19.1 moves against par 14–16 (one 16-move solution).
- Wall time 9.8 s of the 60 s budget (slowest execution 16% of it).
- Also 30/30 on a self-drawn set of random 16–18-move scrambles (mean 18.4
  moves).

## Layout

- `main.ts` — entry point: reads `/input/<id>/cube.txt`, writes
  `/output/<id>/solution.txt`.
- `solver.mjs` — the solver (cube model, coordinates, tables, search).
