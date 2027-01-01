import { z } from "zod";

import { CAP_PERIODS } from "@/lib/cap-period";

/** What an owner chose for their profile. Shared by the website's API and the apps'. */
export const settingsSchema = z.object({ capPeriod: z.enum(CAP_PERIODS) });
export type Settings = z.infer<typeof settingsSchema>;
