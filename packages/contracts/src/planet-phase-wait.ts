import {z} from 'zod';
import {IdentifierSchema, TimestampSchema} from './protocol.js';

/** A bounded notification about an already public ordinary turn. No command, seat or private view travels on this path. */
export const PlanetPhaseWaitRequestSchema = z.strictObject({
  operation: z.literal('phaseWait'),
  matchId: IdentifierSchema,
  phaseId: IdentifierSchema,
});
export type PlanetPhaseWaitRequest = z.infer<typeof PlanetPhaseWaitRequestSchema>;

/** A positive hint prompts a normal authorized read. The time of a held response is not a clock sample. */
export const PlanetPhaseWaitResponseSchema = z.strictObject({
  ok: z.literal(true),
  serverTimeMs: TimestampSchema,
  result: z.strictObject({changed: z.boolean()}),
});
