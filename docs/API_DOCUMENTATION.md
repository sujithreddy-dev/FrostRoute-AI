# FrostRoute simulation API

The base URL is the future ApiBaseUrl stack output. No endpoint is deployed. The local contract tests use HTTP API payload format 2.0 events and injected storage. Run `npm test` inside backend.

## Request contract

- GET /health is public. Other routes require a bearer access token from the configured issuer for the configured audience with scope `frostroute/simulate` and a distinct subject. The gateway verifies the JWT. Lambda uses gateway-provided claims, never identity fields in the body.
- Use application/json objects up to 16 KiB. Send a fresh `Idempotency-Key` of 16–80 letters, digits, underscores or hyphens on every POST or PUT except preview. A UUID is suitable. Reuse the exact key and payload for retries including after timeouts. Reusing a key with changed input returns 409. Creation uses the owner and key to derive a stable ID. Always choose a fresh key for a new simulation.
- Send the last observed integer `version` in every mutation and preview except creation. A successful write increments the version. On conflict, reload the simulation and regenerate dependent proposals. Never resend stale calculations as authoritative state.
- Times are seconds since the simulated 09:00 IST shift start. Expiry is Unix epoch seconds. Distances are kilometres. A null ETA indicates an unavailable forecast.
- Successful simulation responses have the form `{"data":{"id":"…","version":1,"result":{}}}`. The result can also be an array. Session IDs contain 32 lowercase hexadecimal characters.

## Routes

| Method | Path | Input and result |
|---|---|---|
| GET | /health | 200 with process status only |
| POST | /simulations | Optional scenario standard or christmas. 201 with expiry and analytics |
| GET | /simulations/{id} | 200 with current checkpoint, fleet, warehouses, packages, weather, active incidents, hazard zones, analytics and recent histories |
| PUT | /simulations/{id} | Version and optional simulationTime or hazards. 200 with saved time |
| GET | /simulations/{id}/vehicles | 200 with dynamic vehicle records |
| GET | /simulations/{id}/packages | 200 with package records |
| POST | /simulations/{id}/packages | 201 with server-created queued package |
| POST | /simulations/{id}/optimize | Vehicle ID, version and optional strategy. 200 with proposal and stored history summary |
| POST | /simulations/{id}/allocate | Read-only preview with version and optional strategy and recovery vehicle ID |
| POST | /simulations/{id}/apply-allocation | Same inputs as preview plus proposalId. 200 with applied manifest changes and metrics |
| GET | /simulations/{id}/incidents | 200 with active incidents, including closures |
| POST | /simulations/{id}/incidents | Create, change or resolve an incident. 200 with active list |
| GET | /simulations/{id}/analytics | 200 with authoritative delivery summary |

## Examples

Health returns `{"data":{"status":"ok"}}`. Create a held shift with 100 existing parcels and 25 queued gifts using POST /simulations with `{"scenario":"christmas"}`. An illustrative response excerpt follows. IDs and expiration vary.

```json
{"data":{"id":"0123456789abcdef0123456789abcdef","version":1,"result":{"expiresAt":1800000000,"analytics":{"total":125,"queued":25,"loaded":100}}}}
```

Preview with POST /simulations/{id}/allocate and `{"version":1,"strategy":"Priority First"}`. The response includes a proposalId, assignments with score, reason, ETA and free slots, rejected packages with reasons, and before/after forecasts. Example excerpt for that scenario:

```json
{"data":{"id":"0123456789abcdef0123456789abcdef","version":1,"result":{"considered":25,"before":{"queued":25},"after":{"queued":5,"assigned":120,"utilization":"77%"}}}}
```

Apply with POST /simulations/{id}/apply-allocation using the full returned digest in place of the placeholder.

```json
{"version":1,"strategy":"Priority First","proposalId":"<returned digest>"}
```

Other strategies are Fastest Delivery and Balanced Fleet. Include `"recovery":"FR-01"` in both calls to plan unloading a broken vehicle at its depot. The handler recomputes the plan from stored data. No client-supplied assignments are accepted. At most 80 packages can be considered for one apply operation. Over-limit plans fail as a whole. The returned version is 2 for this first application.

### Independent examples against a fresh standard simulation

POST packages adds one queued parcel. Use one of the fleet destinations, a known depot, category and priority, and a deadline between the current simulation time and one year from shift start. The session limit is 200 packages.

```json
{"version":1,"category":"Books","priority":"Urgent","destination":"Kufri","warehouseId":"WH-01","deadline":2000}
```

PUT a checkpoint with `{"version":1,"simulationTime":60,"hazards":[{"way":321104663,"hazard":80}]}`. Time must move forward within 86,400 seconds. Advancing starts eligible journeys and uses server-side movement calculations. Omitting time leaves movement unchanged. The hazards array replaces the current list with up to 20 known road ways and integer severity 0–100. Omit it to preserve the list. GET the simulation to restore the latest checkpoint. The same static route data must be available to the client.

POST optimize with `{"version":1,"vehicleId":"FR-02","strategy":"winter"}`. Strategies are winter, fastest and shortest. The server checks truck access and closures, applies weather and configured hazard penalties, and runs Dijkstra. A feasible response includes geometry, edge IDs, explored and evaluated counts, time, distance, cost, measured runtime and before/after delivery impact. Infeasible proposals carry a reason. This operation saves a summary and increments version. It does not install a replacement route.

POST incidents accepts one of these shapes using the current version on each call. The closure example uses a real road key from the packaged Dhalli route.

```json
{"version":1,"kind":"weather","intensity":75,"fog":false}
```
```json
{"version":1,"kind":"closure","roadKey":"1834089063:1834089069"}
```
```json
{"version":1,"kind":"breakdown","vehicleId":"FR-01"}
```
```json
{"version":2,"kind":"resolve","incidentId":"INC-1"}
```

## Failures

Handler errors use `{"error":{"message":"Version conflict, reload simulation"}}`. Gateway-generated authentication and throttling responses may use their own format.

| Status | Meaning |
|---|---|
| 400 / 415 | Invalid fields, JSON, key, version or media type |
| 401 / 403 | Missing identity, invalid token or insufficient scope |
| 404 | Unknown route, resource or another owner's session |
| 409 | Stale version, reused key, invalid proposal or operational conflict |
| 410 | Expired session pending deletion |
| 413 | Payload, allocation, session size or transaction budget exceeded |
| 429 / 503 | Throttling or temporary failure. Retry with bounded backoff and the original key |
