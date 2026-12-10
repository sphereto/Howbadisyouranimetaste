import type { Registered } from "../ctx";
import { HABIT_DETECTORS } from "./habits";
import { INSIGHT_DETECTORS } from "./insight";
import { MAL_DETECTORS } from "./myanimelist";
import { TEMPORAL_DETECTORS } from "./temporal";
import { TITLE_DETECTORS } from "./titles";

/** The original v1 detectors, in their original order. Frozen: the golden test proves they still write the same roasts. */
export const LEGACY_DETECTORS: Registered[] = [...TITLE_DETECTORS, ...HABIT_DETECTORS, ...MAL_DETECTORS];
/** Everything. To add a capability, write a detector file and append it here. */
export const DETECTORS: Registered[] = [...LEGACY_DETECTORS, ...INSIGHT_DETECTORS, ...TEMPORAL_DETECTORS];
