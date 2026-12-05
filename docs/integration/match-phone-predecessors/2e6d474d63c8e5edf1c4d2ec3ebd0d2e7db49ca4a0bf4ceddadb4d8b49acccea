import {planetCanPlayFilm} from './planet-release-capabilities.js';
import {FoodTaskCommandRequestSchema,FoodTaskPublicViewSchema,FoodTaskPlayerViewSchema} from './planet-food-task.js';
import {z} from 'zod';
import {IdentifierSchema,SeatIdSchema,TimestampSchema} from './protocol.js';
import {CrewCharacterIdSchema,CrewDisplayNameSchema} from './lobby-identity.js';
import {PlanetCommandRequestSchema,PlanetPublicViewSchema,PlanetPlayerViewSchema,PlanetVersionsSchema,PlanetRoleSchema,PlanetFactionSchema,PLANET_FOOD_TASK_PINS,PLANET_BOARDING_DUSK_ART_VERSION} from './planet-game.js';
import type {PlanetRole} from './planet-game.js';

const requestId={requestId:IdentifierSchema};
const match={matchId:IdentifierSchema};
const name=CrewDisplayNameSchema;
/** Explicit read capability. Older clients omit it and continue receiving the original view shape. */
export const PLANET_MATCH_SCREEN_PROJECTION = 'match-screens-1' as const;
export const PlanetServiceRequestSchema=z.discriminatedUnion('operation',[
  // The phone supplies its host's player name when opening a room. Older create
  // requests (including saved retries) still describe a facilitator-only room.
  z.strictObject({operation:z.literal('create'),...requestId,playerCount:z.union([z.literal(7),z.literal(8),z.literal(9)]),hostPlayerName:name.optional()}),
  z.strictObject({operation:z.literal('requestAdmission'),...requestId,roomCode:z.string().regex(/^[A-Z0-9]{6}$/),kind:z.enum(['player','display']),displayName:name}),
  z.strictObject({operation:z.literal('approveAdmission'),...match,...requestId,admissionId:IdentifierSchema}),
  z.strictObject({operation:z.literal('setBots'),...match,...requestId,count:z.number().int().min(0).max(9)}),
  z.strictObject({operation:z.literal('beginSetup'),...match,...requestId}),
  z.strictObject({operation:z.literal('chooseCharacter'),...match,...requestId,characterId:CrewCharacterIdSchema}),
  z.strictObject({operation:z.literal('ready'),...match,...requestId}),
  z.strictObject({operation:z.literal('read'),...match,projection:z.literal(PLANET_MATCH_SCREEN_PROJECTION).optional()}),
  z.strictObject({operation:z.literal('command'),request:PlanetCommandRequestSchema}),
  z.strictObject({operation:z.literal('foodCommand'),request:FoodTaskCommandRequestSchema}),
  z.strictObject({operation:z.literal('foodReceipt'),...match,commandId:IdentifierSchema}),
  z.strictObject({operation:z.literal('foodHeartbeat'),...match,taskId:IdentifierSchema}),
  z.strictObject({operation:z.literal('receipt'),...match,commandId:IdentifierSchema}),
  z.strictObject({operation:z.literal('advance'),...match}),
  z.strictObject({operation:z.literal('runBots'),...match}),
  z.strictObject({operation:z.literal('abort'),...match,...requestId}),
  z.strictObject({operation:z.literal('issueRecovery'),...match,...requestId,seatId:SeatIdSchema}),
  z.strictObject({operation:z.literal('redeemRecovery'),...match,...requestId,recoveryCode:z.string().min(16).max(128)}),
]);
export type PlanetServiceRequest=z.infer<typeof PlanetServiceRequestSchema>;
/** Server binds this standing to the authenticated caller and its original admission request.
 * It is never inferred from a remembered device mode, null seat, or successful HTTP status.
 */
export const PlanetAdmissionStandingSchema=z.strictObject({
  requestId:IdentifierSchema,kind:z.enum(['player','display']),
  status:z.enum(['pending','admitted','declined','closed']),
});
export type PlanetAdmissionStanding=z.infer<typeof PlanetAdmissionStandingSchema>;
export const PlanetRecoveryResultSchema=z.strictObject({...match,seatId:SeatIdSchema});
export type PlanetRecoveryResult=z.infer<typeof PlanetRecoveryResultSchema>;
/** Service setup version, independent of engine/rules/artwork. Legacy packets omit it. */
export const PLANET_SETUP_FLOW_VERSION=2 as const;
export const PLANET_BOARDING_DURATION_MS=10_000;
export const PLANET_TIMED_READING_SETUP_FLOW_VERSION=3 as const;
export const PLANET_ROLE_CARD_DURATION_MS=20_000;
export const PLANET_ROLE_FILM_DURATION_MS=10_000;
export const PLANET_READING_DURATION_MS=30_000;
export const PLANET_PRIVATE_FILM_SETUP_FLOW_VERSION=4 as const;
export const PLANET_PRIVATE_FILM_ROLE_CARD_DURATION_MS=10_000;
export const PLANET_PRIVATE_FILM_ROLE_FILM_DURATION_MS=20_000;
export const PlanetSetupFlowVersionSchema=z.union([
  z.literal(PLANET_SETUP_FLOW_VERSION),
  z.literal(PLANET_TIMED_READING_SETUP_FLOW_VERSION),
  z.literal(PLANET_PRIVATE_FILM_SETUP_FLOW_VERSION),
]);

export function planetTimedReadingDurations(flowVersion:unknown):{cardMs:number;filmMs:number}|null {
  switch(flowVersion){
    case PLANET_TIMED_READING_SETUP_FLOW_VERSION:
      return {cardMs:PLANET_ROLE_CARD_DURATION_MS,filmMs:PLANET_ROLE_FILM_DURATION_MS};
    case PLANET_PRIVATE_FILM_SETUP_FLOW_VERSION:
      return {cardMs:PLANET_PRIVATE_FILM_ROLE_CARD_DURATION_MS,filmMs:PLANET_PRIVATE_FILM_ROLE_FILM_DURATION_MS};
    default:return null;
  }
}

export const PlanetPrivateRoleFilmContactSchema=z.strictObject({
  seatId:SeatIdSchema,
  characterId:CrewCharacterIdSchema,
});
export const PlanetPrivateRoleFilmSchema=z.strictObject({
  contacts:z.array(PlanetPrivateRoleFilmContactSchema).max(3),
});
export type PlanetPrivateRoleFilmContact=z.infer<typeof PlanetPrivateRoleFilmContactSchema>;
export type PlanetPrivateRoleFilm=z.infer<typeof PlanetPrivateRoleFilmSchema>;

export function planetPrivateRoleFilmContactCount(role:PlanetRole,playerCount:7|8|9):number {
  switch(role){
    case 'Insider':return 3;
    case 'Hacker':return playerCount===9?2:1;
    case 'Undercover':return playerCount===7?1:2;
    case 'Red Disabler':return playerCount-7;
    default:return 0;
  }
}

export function comparePlanetPrivateRoleFilmContacts(
  role:PlanetRole,left:PlanetPrivateRoleFilmContact,right:PlanetPrivateRoleFilmContact,
):number {
  const a=role==='Insider'?left.characterId:left.seatId;
  const b=role==='Insider'?right.characterId:right.seatId;
  return a<b?-1:a>b?1:0;
}
/** Offered only by the saved Food owner profile. Uses public step identity, never a private task id. */
export const PlanetFoodStreamOfferSchema=z.strictObject({
  version:z.literal(1),phaseId:IdentifierSchema,foodStepId:IdentifierSchema,
});
export type PlanetFoodStreamOffer=z.infer<typeof PlanetFoodStreamOfferSchema>;
export const PlanetSessionSnapshotSchema=z.strictObject({
  matchId:IdentifierSchema,roomCode:z.string().regex(/^[A-Z0-9]{6}$/),versions:PlanetVersionsSchema,
  setupFlowVersion:PlanetSetupFlowVersionSchema.optional(),
  status:z.enum(['lobby','choosing','reading','boarding','running','finished','aborted']),
  playerCount:z.union([z.literal(7),z.literal(8),z.literal(9)]),isHost:z.boolean(),selfSeatId:SeatIdSchema.nullable(),
  admission:PlanetAdmissionStandingSchema.nullable(),
  members:z.array(z.strictObject({seatId:SeatIdSchema,displayName:name,characterId:CrewCharacterIdSchema.nullable(),controller:z.enum(['human','bot']),ready:z.boolean()})).max(9),
  pendingAdmissions:z.array(z.strictObject({id:IdentifierSchema,kind:z.enum(['player','display']),displayName:name})),
  setup:z.strictObject({id:IdentifierSchema,startedAt:TimestampSchema.optional(),roleFilmStartsAt:TimestampSchema.optional(),endsAt:TimestampSchema}).nullable(),
  privateRole:z.strictObject({
    role:PlanetRoleSchema,faction:PlanetFactionSchema,
    knowledge:PlanetPlayerViewSchema.shape.knowledge,
  }).nullable(),
  privateRoleFilm:PlanetPrivateRoleFilmSchema.optional(),
  publicView:PlanetPublicViewSchema.nullable(),playerView:PlanetPlayerViewSchema.nullable(),
  foodPublicView:FoodTaskPublicViewSchema.nullable().optional(),foodPlayerView:FoodTaskPlayerViewSchema.nullable().optional(),
  foodStream:PlanetFoodStreamOfferSchema.optional(),
}).superRefine((value,ctx)=>{
  const denied=value.admission!==null&&value.admission.status!=='admitted';
  const privateFilmFlow=value.setupFlowVersion===PLANET_PRIVATE_FILM_SETUP_FLOW_VERSION;
  if(value.versions.assetManifestVersion===PLANET_BOARDING_DUSK_ART_VERSION&&!privateFilmFlow)
    ctx.addIssue({code:'custom',path:['setupFlowVersion'],message:'Boarding at Dusk requires the private film setup'});
  if(privateFilmFlow&&!planetCanPlayFilm(value.versions,value.setupFlowVersion,'role'))
    ctx.addIssue({code:'custom',path:['setupFlowVersion'],message:'Private film setup requires its exact Planet release tuple'});
  const timedReading=planetTimedReadingDurations(value.setupFlowVersion);
  const food=value.versions.engineVersion===PLANET_FOOD_TASK_PINS.engineVersion;
  if(value.foodStream&&(!food||denied||value.status!=='running'||value.publicView?.phase.kind!=='FOOD_SUPPLY'
    ||value.foodPublicView?.step?.kind!=='AWAY'||value.foodStream.phaseId!==value.publicView.phase.id
    ||value.foodStream.foodStepId!==value.foodPublicView.step.stepId))
    ctx.addIssue({code:'custom',message:'Food stream requires the admitted active public Food step'});
  for(const key of ['foodPublicView','foodPlayerView'] as const) {
    if(food ? !Object.hasOwn(value,key) : Object.hasOwn(value,key))ctx.addIssue({code:'custom',message:'Food snapshots are exact-tuple bound'});
  }
  if(food) {
    const publicFood=value.foodPublicView,privateFood=value.foodPlayerView;
    if(privateFood?.participantTask&&!privateFood.participantTask.ownReturnPlacement)ctx.addIssue({code:'custom',message:'Runtime participant requires its server-computed own return place'});
    if((value.publicView!==null)!==(publicFood!==null&&publicFood!==undefined)
      ||(value.playerView!==null)!==(privateFood!==null&&privateFood!==undefined))
      ctx.addIssue({code:'custom',message:'Food audiences match ordinary snapshot admission'});
    for(const f of [publicFood,privateFood])if(f&&(f.matchId!==value.matchId||JSON.stringify(f.versions)!==JSON.stringify(value.versions)
      ||f.round!==value.publicView?.round||f.phaseId!==value.publicView?.phase.id))ctx.addIssue({code:'custom',message:'Food uses the same authoritative snapshot context'});
    if(privateFood&&(privateFood.seatId!==value.selfSeatId||privateFood.serverNowMs!==publicFood?.serverNowMs))
      ctx.addIssue({code:'custom',message:'Food own seat and single response clock agree'});
  }
  if(value.status==='boarding'){
    if(value.setupFlowVersion===undefined)
      ctx.addIssue({code:'custom',message:'Boarding requires its saved setup flow version'});
    if(value.privateRole!==null||value.publicView!==null||value.playerView!==null)
      ctx.addIssue({code:'custom',message:'Boarding exposes no private role or game views'});
    if(!denied&&(!value.setup||value.setup.startedAt===undefined
      ||value.setup.endsAt-value.setup.startedAt!==PLANET_BOARDING_DURATION_MS
      ||value.members.length!==value.playerCount||value.members.some(member=>member.characterId===null||!member.ready)))
      ctx.addIssue({code:'custom',message:'Admitted boarding requires an exact interval and the complete ready public roster'});
  }else if(value.status==='reading'&&timedReading){
    if(!denied&&(!value.setup||value.setup.startedAt===undefined||value.setup.roleFilmStartsAt===undefined
      ||value.setup.roleFilmStartsAt-value.setup.startedAt!==timedReading.cardMs
      ||value.setup.endsAt-value.setup.roleFilmStartsAt!==timedReading.filmMs
      ||value.setup.endsAt-value.setup.startedAt!==PLANET_READING_DURATION_MS
      ||value.members.length!==value.playerCount||value.members.some(member=>member.characterId===null)))
      ctx.addIssue({code:'custom',message:'Timed reading requires its exact saved card and film interval and full roster'});
  }else if(value.setup?.startedAt!==undefined)
    ctx.addIssue({code:'custom',message:'Only boarding or versioned timed reading carries a setup start timestamp'});
  if(value.setup?.roleFilmStartsAt!==undefined&&(value.status!=='reading'||!timedReading))
    ctx.addIssue({code:'custom',message:'Only versioned timed reading carries a role film boundary'});
  if(value.privateRoleFilm){
    const film=value.privateRoleFilm,role=value.privateRole?.role,knowledge=value.privateRole?.knowledge;
    const ownMembers=value.members.filter(member=>member.seatId===value.selfSeatId);
    const ownMember=ownMembers[0];
    if(!privateFilmFlow||value.status!=='reading'||denied||value.admission?.kind==='display'||!role
      ||ownMembers.length!==1||ownMember?.controller!=='human'||ownMember.characterId===null||ownMember.ready)
      ctx.addIssue({code:'custom',path:['privateRoleFilm'],message:'Role film requires its own admitted, unready human reading view'});
    if(role==='Red Disabler'&&value.playerCount===7||role==='Engineer'&&value.playerCount!==9
      ||role&&film.contacts.length!==planetPrivateRoleFilmContactCount(role,value.playerCount))
      ctx.addIssue({code:'custom',path:['privateRoleFilm','contacts'],message:'Role film contact count must match the own role and player count'});
    const seats=new Set<PlanetPrivateRoleFilmContact['seatId']>();
    const characters=new Set<PlanetPrivateRoleFilmContact['characterId']>();
    for(const [index,contact] of film.contacts.entries()){
      const attendee=value.members.filter(member=>member.seatId===contact.seatId);
      const previous=film.contacts[index-1];
      if(contact.seatId===value.selfSeatId||contact.characterId===ownMember?.characterId
        ||attendee.length!==1||attendee[0]?.characterId!==contact.characterId
        ||seats.has(contact.seatId)||characters.has(contact.characterId)
        ||role&&previous&&comparePlanetPrivateRoleFilmContacts(role,previous,contact)>=0)
        ctx.addIssue({code:'custom',path:['privateRoleFilm','contacts',index],message:'Role film contacts must be distinct public attendees in canonical order'});
      seats.add(contact.seatId);
      characters.add(contact.characterId);
    }
    const knownUndercover=knowledge?.knownUndercoverSeatId;
    if(role==='Insider'&&(knowledge?.insiderSeatIds.length!==3||knowledge.insiderSeatIds.some(seatId=>!seats.has(seatId)))
      ||(role==='Hacker'||role==='Red Disabler')&&(!knownUndercover||!seats.has(knownUndercover)))
      ctx.addIssue({code:'custom',path:['privateRoleFilm','contacts'],message:'Role film contacts must agree with the viewer’s existing knowledge'});
  }
  if(denied&&(value.isHost||value.selfSeatId!==null||value.members.length!==0||value.pendingAdmissions.length!==0
    ||value.setup!==null||value.privateRole!==null||value.publicView!==null||value.playerView!==null))
    ctx.addIssue({code:'custom',message:'Unapproved admission carries no admitted audience data'});
  if(value.admission?.kind==='display'&&(value.selfSeatId!==null||value.privateRole!==null||value.playerView!==null))
    ctx.addIssue({code:'custom',message:'Display admission carries no player data'});
  if(!value.isHost&&value.pendingAdmissions.length!==0)
    ctx.addIssue({code:'custom',message:'Pending admissions are host-only'});
});
export type PlanetSessionSnapshot=z.infer<typeof PlanetSessionSnapshotSchema>;
export interface PlanetServiceSuccess {ok:true;serverTimeMs:number;result:unknown}
export interface PlanetServiceFailure {ok:false;serverTimeMs:number;error:{code:'UNAUTHENTICATED'|'FORBIDDEN'|'INVALID_REQUEST'|'NOT_FOUND'|'NOT_ALLOWED'|'REQUEST_ID_CONFLICT'|'COMMAND_ID_CONFLICT'|'UNAVAILABLE'|'RATE_LIMITED'}}
export type PlanetServiceResponse=PlanetServiceSuccess|PlanetServiceFailure;
