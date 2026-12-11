import { z } from "zod";

export const createMatchSchema = z.object({
  name: z
    .string({ error: "Name is required" })
    .min(1, { message: "Name is required" }),
  teamIds: z
    .array(z.string())
    .min(2, { message: "Select only 2 teams" })
    .max(2, { message: "Select only 2 teams" }),
  overs: z
    .number({
      error: (issue) => (issue.input === undefined ? "Overs is required" : "Invalid Number"),
    })
    .min(1, "Overs must be greater than 0")
    .max(50),
  batFirst: z.string(),
  allowSinglePlayer: z.boolean().optional(),
  allowSharedPlayers: z.boolean().nullish(),
});

export type CreateMatchSchema = z.infer<typeof createMatchSchema>;

export const updateMatchSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1, { message: "Name is required" }).optional(),
  overs: z.number().min(1).max(50).optional(),
  teamIds: z.array(z.string()).optional(),
  batFirst: z.string().optional(),
  allowSinglePlayer: z.boolean().optional(),
  allowSharedPlayers: z.boolean().nullish(),
});

export type UpdateMatchSchema = z.infer<typeof updateMatchSchema>;
