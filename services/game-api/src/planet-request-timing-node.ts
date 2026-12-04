import {AsyncLocalStorage} from 'node:async_hooks';
import {bindPlanetRequestTiming} from './planet-request-timing.js';

export const withPlanetRequestTiming = bindPlanetRequestTiming(new AsyncLocalStorage());
