# BridgeAI and Resource Map disclosure

BridgeAI is an optional, server-side requirement extractor. It sends only the
user's natural-language search request to OpenRouter. The exact configured free
model is `google/gemma-4-31b-it:free`. The model returns a strictly validated
requirements object. It never chooses resources, scores results, checks
availability, authorizes users, or creates bookings.

ResourceBridge applies deterministic matching to database records. Geographic
distance uses the Haversine straight-line formula and contributes up to 15
proximity points after the existing explainable score. Results outside the
selected radius are excluded. OpenStreetMap tiles are loaded only when the map
is used and attribution is displayed. Tile failure leaves list discovery
usable.

Set `OPENROUTER_API_KEY` and `OPENROUTER_MODEL` only as server-side Worker
secrets. The application accepts only the allowlisted free model above and
never falls back to a paid model. Missing keys, HTTP 429, outages and invalid
responses fall back to deterministic keyword search. No key is committed or
sent to the browser. AI requests are authenticated, rate-limited, bounded and
protected against credential-bearing or HTML input. Generated text is escaped
before rendering.

All institutions, coordinates and resources are synthetic demo data. Distances
are not travel distances and no route or travel-time claim is made.

OpenCode CLI 2.4.1 free models used in this implementation were
`opencode/muse-ember-1.1-free` for BridgeAI and `opencode/flint-v1.1-free` for
the geographic module attempt. Codex performed integration, security review,
tests and documentation. The map UI was completed by Codex after the free
OpenCode map task reached its usage limit. No live OpenRouter smoke test was
performed because no authorized API key was configured.
