import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const read = (relative) =>
  readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");

const tracking = read("../components/transport/location-tracking.tsx");
const map = read("../components/orders/delivery-map.tsx");
const liveMap = read("../components/transport/live-map.tsx");
const page = read("../app/orders/[id]/page.tsx");
const controller = read("../../api/src/checkpoints/checkpoints.controller.ts");
const service = read("../../api/src/checkpoints/checkpoints.service.ts");

// F2h: the transporter's tracking screen persists its GPS trail into the
// checkpoint ledger, and the buyer's order map follows it live.

test("the tracking screen streams throttled live pings to the ledger", () => {
  // one evidence row per meaningful move, never per GPS tick
  assert.match(tracking, /const PING_MIN_DISTANCE_M = 100;/);
  assert.match(tracking, /const PING_MIN_INTERVAL_MS = 3_000;/);
  assert.match(tracking, /const PING_SLOW_INTERVAL_MS = 60_000;/);
  assert.match(tracking, /const PING_SLOW_DISTANCE_M = 30;/);
  // the write goes to the existing checkpoint endpoint with auth
  assert.match(
    tracking,
    /fetch\(\s*`\$\{API_BASE_URL\}\/api\/deliveries\/\$\{context\.deliveryId\}\/checkpoints`/,
  );
  assert.match(tracking, /method: "POST"/);
  assert.match(tracking, /headers: \{ \.\.\.authHeaders\(\), "Content-Type": "application\/json" \}/);
  // IN_TRANSIT pings are location evidence, not state claims — the ledger
  // write never drives OrderStatus/DeliveryStatus
  assert.match(tracking, /type: "IN_TRANSIT"/);
  assert.match(tracking, /accuracyM/);
  assert.match(tracking, /clientAt: new Date\(\)\.toISOString\(\)/);
  // a finished delivery never records another ping
  assert.match(
    tracking,
    /if \(context\.status === "DELIVERED" \|\| context\.status === "FAILED"\) \{\s*return;\s*\}/,
  );
  // fire-and-forget: a dropped ping must not block the screen
  assert.match(tracking, /\.catch\(\(\) => \{\s*\/\/ Offline or unauthenticated/);
});

test("the buyer's order page renders a live checkpoint map", () => {
  // the page resolves the destination pin (GPS pin, else city centre)
  assert.match(page, /import DeliveryMap from "..\/..\/..\/components\/orders\/delivery-map";/);
  assert.match(page, /import \{ resolvePoint \} from "..\/..\/..\/lib\/geo";/);
  assert.match(page, /resolvePoint\(\s*order\.deliveryAddress\.lat,/);
  // the payload contract now carries the pin
  assert.match(
    page,
    /country: string;\s*\/\/ Confirmed destination pin[\s\S]*?lat: number \| null;\s*lng: number \| null;/,
  );
  // mounted inside the delivery tracking card with the live status
  assert.match(
    page,
    /<DeliveryMap\s*deliveryId=\{order\.delivery\.id\}\s*status=\{order\.delivery\.status\}\s*dropoff=\{dropoffPoint\}\s*\/>/,
  );

  // the map reads the ledger incrementally while the run is active
  assert.match(map, /const LIVE_STATUSES = \["ASSIGNED", "PICKED_UP", "IN_TRANSIT"\];/);
  assert.match(map, /const POLL_MS = 15_000;/);
  assert.match(map, /\?since=\$\{encodeURIComponent\(sinceRef\.current\)\}/);
  assert.match(map, /headers: authHeaders\(\)/);
  assert.match(
    map,
    /LIVE_STATUSES\.includes\(status\)\s*\? window\.setInterval/,
  );
  // terminal deliveries load once — no polling after the run ends
  assert.doesNotMatch(
    map.slice(map.indexOf("LIVE_STATUSES.includes(status)")),
    /setInterval\(.*"static"/,
  );
  // read-only view: the map never writes to the ledger
  assert.doesNotMatch(map, /method: "POST"/);
  // the shared map, labelled for the buyer's perspective
  assert.match(map, /import LiveMap, \{ type MapPoint \} from "..\/transport\/live-map";/);
  assert.match(map, /courierTitle="Transporter's position"/);
  assert.match(liveMap, /courierTitle = "Your position"/);
  assert.match(liveMap, /title: courierTitle/);

  // the API accepts the incremental filter (validated, never silently full)
  assert.match(controller, /@Query\("since"\) since\?: string/);
  assert.match(service, /if \(options\?\.since\) \{/);
  assert.match(service, /since must be an ISO 8601 timestamp/);
  assert.match(service, /recordedAt = \{ gt: parsed \};/);
});
