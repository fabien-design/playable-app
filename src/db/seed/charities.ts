// Example partners: fictional. Real partners are still to be signed.
import type { NewCharity } from "../schema";

export const CHARITIES: NewCharity[] = [
  {
    id: "charity_rolling_forward",
    name: "Rolling Forward Fund (example)",
    cause: "Adaptive sports",
    description: "Lends sports wheelchairs and funds adaptive sport sessions for new Players.",
  },
  {
    id: "charity_warm_steps",
    name: "Warm Steps Network (example)",
    cause: "Homeless support",
    description: "Provides shoes, warm clothes and free sport sessions to people experiencing homelessness.",
  },
];

/** Fictional Sponsors that fund Donations (used from slice 6). */
export const SPONSORS = ["Northpoint Health (example)", "Fieldline Equipment (example)"] as const;
