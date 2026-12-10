// Pass 2 content: appended to ENCOUNTERS in data.js. Events and reactions in content/events.js; stake arcs, contract-chain
// finales and contract arrival scenes in content/arcs.js.
import { EVENTS } from './content/events.js';
import { ARCS } from './content/arcs.js';
export const MORE_ENCOUNTERS = [...EVENTS, ...ARCS];
