import {PlanetFoodTransportRequestSchema,PlanetPhaseWaitRequestSchema,PlanetPhaseWaitResponseSchema,PlanetServiceRequestSchema} from '@mothership/contracts';
import type {PlanetFoodTransportRequest,PlanetPhaseWaitRequest,PlanetServiceRequest} from '@mothership/contracts';
export type {PlanetPhaseWaitRequest,PlanetServiceRequest};
/** Shared validation remains in the client core; browser adapters only carry validated bytes. */
export function readPlanetRequest(value:unknown):PlanetServiceRequest{return PlanetServiceRequestSchema.parse(value);}
export function readPlanetFoodTransportRequest(value:unknown):PlanetFoodTransportRequest{return PlanetFoodTransportRequestSchema.parse(value);}
export function readPlanetPhaseWaitRequest(value:unknown):PlanetPhaseWaitRequest{return PlanetPhaseWaitRequestSchema.parse(value);}
export function readPlanetPhaseWaitHint(value:unknown):boolean|null{
 const parsed=PlanetPhaseWaitResponseSchema.safeParse(value);
 return parsed.success?parsed.data.result.changed:null;
}
