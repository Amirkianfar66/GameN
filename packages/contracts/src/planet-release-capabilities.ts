import {
  PLANET_ORIGINAL_PINS, PLANET_SYNC_PINS, PLANET_GAME_PINS, PLANET_PHONE_OFFER_PINS,
  PLANET_BLACKOUT_PINS, PLANET_FOOD_TASK_PINS, PLANET_ROOM_DRAWING_ART_VERSION, PLANET_BOARDING_DUSK_ART_VERSION,
  PLANET_BOARDING_LAST_LIGHT_ART_VERSION, PLANET_PAINTED_ROOMS_FOOD_ART_VERSION, PlanetVersionsSchema,
} from './planet-game.js';
import capabilityData from './planet-art-capabilities.json' with {type: 'json'};

/** Presentation admission only. This never authorizes a command, a session or a deadline. */
export interface PlanetReleaseCapabilities {
  readonly libraryArt: boolean;
  readonly crewDrawing: boolean;
  readonly roleFilms: boolean;
  readonly boardingFilm: boolean;
  readonly boardingFilmRelease?: 'boarding-at-dusk-1.0.0' | 'boarding-at-last-light-1.0.0';
  readonly food: boolean;
  readonly foodSurface?: 'food-0.2.0';
  readonly roomDrawing?: 'room-drawing-1.0.0' | 'room-views-1.1.0';
  readonly roleFilmSetupFlows: readonly (2 | 3 | 4 | null)[];
  readonly boardingSetupFlows: readonly (2 | 3 | 4)[];
}

type Pins = Readonly<{protocolVersion: number; engineVersion: string; rulesetVersion: string; rulesetHash: string}>;
interface ArtRelease {
  readonly parent: string | null;
  readonly pins: readonly Pins[];
  readonly capabilities: PlanetReleaseCapabilities;
}
const privateFeedback = Object.freeze([PLANET_GAME_PINS, PLANET_PHONE_OFFER_PINS, PLANET_BLACKOUT_PINS]);
const historical = Object.freeze([PLANET_ORIGINAL_PINS, PLANET_SYNC_PINS, ...privateFeedback]);
const food = Object.freeze([PLANET_FOOD_TASK_PINS]);
const pins: Record<keyof typeof capabilityData, readonly Pins[]> = {
  'design-0.5.0': historical,
  'design-0.6.0': privateFeedback,
  'design-0.7.0': privateFeedback,
  'design-0.8.0': privateFeedback,
  'design-0.9.0': food,
  [PLANET_ROOM_DRAWING_ART_VERSION]: food,
  [PLANET_BOARDING_DUSK_ART_VERSION]: food,
  [PLANET_BOARDING_LAST_LIGHT_ART_VERSION]: food,
  [PLANET_PAINTED_ROOMS_FOOD_ART_VERSION]: food,
};

function flow(value: number | null): 2 | 3 | 4 | null {
  if (value !== null && value !== 2 && value !== 3 && value !== 4) throw Error('Unregistered presentation setup flow');
  return value;
}

/**
 * Shared extension of the existing art-release registry. Build admission and browser dispatch
 * consume these same capabilities; immutable artwork manifests retain their original identities.
 * Every successor is explicit. A larger version number grants no compatibility.
 */
export const PLANET_ART_RELEASES: Readonly<Record<string, ArtRelease>> = Object.freeze(Object.fromEntries(
  Object.entries(capabilityData).map(([version, entry]) => {
    const {roomDrawing, boardingFilmRelease, foodSurface, ...capabilities} = {
      roomDrawing: undefined, boardingFilmRelease: undefined, foodSurface: undefined, ...entry.capabilities,
    };
    if (roomDrawing !== undefined && roomDrawing !== 'room-drawing-1.0.0' && roomDrawing !== 'room-views-1.1.0')
      throw Error('Unregistered room drawing');
    if (foodSurface !== undefined && (foodSurface !== 'food-0.2.0' || !capabilities.food))
      throw Error('Unregistered Food surface');
    if (boardingFilmRelease !== undefined && boardingFilmRelease !== 'boarding-at-dusk-1.0.0'
      && boardingFilmRelease !== 'boarding-at-last-light-1.0.0') throw Error('Unregistered boarding film');
    return [version, Object.freeze({
      parent: entry.parent,
      pins: pins[version as keyof typeof capabilityData],
      capabilities: Object.freeze({...capabilities,
        ...(roomDrawing === undefined ? {} : {roomDrawing}),
        ...(foodSurface === undefined ? {} : {foodSurface}),
        ...(boardingFilmRelease === undefined ? {} : {boardingFilmRelease}),
        roleFilmSetupFlows: Object.freeze(capabilities.roleFilmSetupFlows.map(flow)),
        boardingSetupFlows: Object.freeze(capabilities.boardingSetupFlows.map(value => {
          const result = flow(value);
          if (result === null) throw Error('Boarding requires a server-owned setup stage');
          return result;
        })),
      }),
    })];
  }),
));

/** Saved sessions remain readable independently of whether their setup flow offers a film. */
export function resolvePlanetReleaseCapabilities(versions: unknown): PlanetReleaseCapabilities | null {
  const parsed = PlanetVersionsSchema.safeParse(versions);
  if (!parsed.success) return null;
  const v = parsed.data;
  if (!Object.hasOwn(PLANET_ART_RELEASES, v.assetManifestVersion)) return null;
  const release = PLANET_ART_RELEASES[v.assetManifestVersion]!;
  return release.pins.some(p => p.protocolVersion === v.protocolVersion && p.engineVersion === v.engineVersion
    && p.rulesetVersion === v.rulesetVersion && p.rulesetHash === v.rulesetHash) ? release.capabilities : null;
}

export function planetCanPlayFilm(versions: unknown, setupFlow: unknown, kind: 'role' | 'boarding'): boolean {
  const capabilities = resolvePlanetReleaseCapabilities(versions);
  if (!capabilities) return false;
  const flow = setupFlow === undefined ? null : setupFlow;
  if (kind === 'role') return capabilities.roleFilms && capabilities.roleFilmSetupFlows.some(v => v === flow);
  return capabilities.boardingFilm && capabilities.boardingSetupFlows.some(v => v === flow);
}

/** Select the replacement only when both the saved match release and its setup flow admit it. */
export function planetBoardingFilmRelease(versions: unknown, setupFlow: unknown): NonNullable<PlanetReleaseCapabilities['boardingFilmRelease']> | null {
  const capabilities = resolvePlanetReleaseCapabilities(versions);
  if (!capabilities?.boardingFilm || !capabilities.boardingSetupFlows.some(flow => flow === setupFlow)) return null;
  return capabilities.boardingFilmRelease ?? null;
}
