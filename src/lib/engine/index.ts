/* The roast engine's public face. Everything else in this folder is internal and organised by concern:
   core (seeded random and text helpers), ctx (the context detectors receive), voice (the house voice),
   detectors/ (what gets noticed), callbacks, grades, picks, profile, plan, oracle, versus, and compose (puts it together). */
export { rng, type Rnd } from "./core";
export { stuckOn, type Ctx, type Detector, type Finding, type Registered, type RoastInput } from "./ctx";
export { buildRoast, LEGACY, type BuildOptions } from "./compose";
export { scanFlags } from "./flags";
export { duel, delta, type VersusInput } from "./versus";
export { DETECTORS, LEGACY_DETECTORS } from "./detectors";
