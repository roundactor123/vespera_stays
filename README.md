# Hotel Rate Comparator (Temporal Workflows)

A full-stack hotel rate comparison engine powered by **Temporal.io** (`@temporalio/sdk`), **Node.js / Express** (TypeScript), and **React / Vite** (TypeScript). It queries two external hotel suppliers in parallel, handles supplier timeouts, retries transient failures, supports graceful mid-flight cancellation, and deterministically selects the lowest rate.

---

## Live Demo

### Search UI (`http://localhost:5173`)
The search view features a full-page photographic backdrop, a 4-slide hero carousel (*Coastal Retreats*, *Island Sanctuaries*, *Boutique Suites*, *Heritage Palaces*), and quick city pills:

![Vespera Stays Hero Carousel & Search UI](docs/ui-hero-carousel.png)

Searching for **Goa** compares Supplier A and Supplier B in parallel and renders the cheapest result (**Alila Diwa Goa** from **Supplier B** at ₹13,800/night):

![Vespera Stays Search Result Card](docs/ui-search-result.png)

### Temporal Workflow Timeline (`http://localhost:8233`)
The Temporal Web UI shows `fetchSupplierA` and `fetchSupplierB` executing concurrently alongside their 5s `CancellationScope` timers:

![Temporal Workflow Execution Timeline](docs/temporal-timeline.png)

---

## Architecture Overview

```mermaid
flowchart LR
    UI["React + Vite Frontend\n(http://localhost:5173)"] -->|"POST /api/search-hotels\n(AbortSignal on cancel)"| API["Express API Server\n(http://localhost:4000)"]
    API -->|"workflow.start()\n& handle.cancel() on close"| TS["Temporal Server\n(localhost:7233)\nUI: http://localhost:8233"]
    TS <-->|"Polls hotel-search-queue"| W["Temporal Worker\n(backend/src/temporal/worker.ts)"]
    W -->|"compareHotelRatesWorkflow"| WF["Workflow Sandbox"]
    WF -->|"fetchSupplierA (parallel)\n5s CancellationScope + 3x retry"| ACTA["Activity: fetchSupplierA"]
    WF -->|"fetchSupplierB (parallel)\n5s CancellationScope + 3x retry"| ACTB["Activity: fetchSupplierB"]
    ACTA -->|"GET /supplierA/hotels\n+ 500ms heartbeat"| SUPA["Mock Supplier A\n(/supplierA/hotels)"]
    ACTB -->|"GET /supplierB/hotels\n+ 500ms heartbeat"| SUPB["Mock Supplier B\n(/supplierB/hotels)"]
    WF -->|"compareRates(a, b)"| CMP["Deterministic Rate Comparator"]
    CMP -->|"FOUND / NOT_FOUND"| API
    API -->|"JSON Response / 502 Error"| UI
```

---

## Complete Workflow & Fault-Tolerance Lifecycle

```mermaid
sequenceDiagram
    actor User
    participant Web as React UI (:5173)
    participant API as Express API (:4000)
    participant Temporal as Temporal Server (:7233)
    participant Worker as Worker / Workflow
    participant SupA as Mock Supplier A
    participant SupB as Mock Supplier B

    User->>Web: Enter City, Check-in, Check-out & submit
    Web->>API: POST /api/search-hotels
    API->>Temporal: Start compareHotelRatesWorkflow (30s execution timeout)
    Temporal->>Worker: Dispatch Workflow Task

    par Parallel Supplier Calls (5s budget each, retries included)
        Worker->>SupA: fetchSupplierA(input, workflowId) [500ms heartbeat]
        Worker->>SupB: fetchSupplierB(input, workflowId) [500ms heartbeat]
    end

    alt Normal / Flaky (recovers on attempt <= 3)
        SupA--xWorker: Attempt 1 & 2 -> HTTP 500 (retries: 500ms, 1000ms)
        SupA-->>Worker: Attempt 3 -> HotelRate[]
        SupB-->>Worker: HotelRate[]
        Worker->>Worker: compareRates(a, b) -> cheapest (tie -> Supplier A)
        Worker-->>API: { status: "FOUND", hotel }
        API-->>Web: 200 OK -> Render ResultCard
    else Slow Supplier (> 5s)
        SupB-->>Worker: HotelRate[] (900ms)
        Note over Worker,SupA: 5s CancellationScope.withTimeout fires
        Worker->>SupA: TRY_CANCEL via heartbeat -> Abort fetch
        Worker->>Worker: compareRates([], b)
        Worker-->>API: { status: "FOUND", hotel (Supplier B) }
        API-->>Web: 200 OK -> Render ResultCard
    else Both Suppliers Empty
        Worker-->>API: { status: "NOT_FOUND", message: "No hotels found" }
        API-->>Web: 200 OK -> "No hotels found"
    else Both Suppliers Fail
        Worker-->>API: ApplicationFailure (AllSuppliersFailed, non-retryable)
        API-->>Web: 502 Bad Gateway -> Error alert with "Try again"
    else User Cancels Mid-way
        User->>Web: Click "Cancel search" (AbortController.abort)
        Web--xAPI: Closes HTTP connection
        API->>Temporal: res.on("close") -> handle.cancel()
        Temporal->>Worker: Cancel Workflow + both Activities
    end
```

### Key Reliability Mechanisms

- **Parallel Execution (`backend/src/temporal/workflows.ts`):** `compareHotelRatesWorkflow` executes `fetchSupplierA` and `fetchSupplierB` concurrently via `Promise.all`.
- **Per-Supplier Time Budget (`CancellationScope.withTimeout`):** Each supplier call is wrapped in a `5000 ms` `CancellationScope` covering all retry attempts. If one supplier exceeds 5s, its scope times out and sends a cancellation request (`ActivityCancellationType.TRY_CANCEL`) while the workflow continues with the other supplier's result.
- **Heartbeat-Driven Cancellation (`backend/src/temporal/activities.ts`):** Both activities emit `ctx.heartbeat()` every `500 ms` (`heartbeatTimeout: '2s'`) and pass `ctx.cancellationSignal` to `fetch()`. When cancelled, the in-flight HTTP request aborts immediately and the mock server clears its pending timer.
- **Automatic Retries:** Configured with `maximumAttempts: 3`, `initialInterval: '500ms'`, and `backoffCoefficient: 2` (`0ms` → `+500ms` → `+1000ms`), allowing transient failures (e.g., failing twice before succeeding on attempt 3) to complete within the 5s budget.
- **Deterministic Rate Comparison (`backend/src/logic/rateComparator.ts`):** Filters out invalid/non-positive prices and sorts by:
  1. Lowest `price`
  2. `Supplier A` before `Supplier B` (deterministic tie-breaker)
  3. Lexicographical `hotelId`
- **Graceful User Cancellation (`backend/src/routes/searchRoutes.ts`):** When the browser aborts the request (via the UI **Cancel search** button or starting a new search), Express listens to `res.on('close')` and calls `handle.cancel()` on the Temporal workflow handle.

---

## Project Structure

```text
hotel-rate-comparator/
├── package.json                                  # Workspace scripts (api, worker, web, test)
├── docs/                                         # UI & Temporal demo screenshots for README
│   ├── ui-hero-carousel.png
│   ├── ui-search-result.png
│   └── temporal-timeline.png
├── backend/
│   ├── package.json
│   ├── jest.config.js
│   ├── tsconfig.json
│   ├── src/
│   │   ├── app.ts                                # Express app, CORS (localhost:5173), route mounting
│   │   ├── server.ts                             # HTTP server entry point (:4000)
│   │   ├── types/hotel.ts                        # Shared SearchInput, HotelRate, ComparisonResult types
│   │   ├── logic/rateComparator.ts               # Deterministic rate sorting & tie-breaking
│   │   ├── routes/searchRoutes.ts                # POST /api/search-hotels (validation + Temporal trigger)
│   │   ├── suppliers/
│   │   │   ├── mockData.ts                       # City hotel datasets (Goa, Jaipur, Paris, Tokyo, Zurich, Mumbai, fallback)
│   │   │   └── supplierRoutes.ts                 # GET /supplierA/hotels & /supplierB/hotels simulators
│   │   └── temporal/
│   │       ├── client.ts                         # Singleton Temporal Connection & Client (:7233)
│   │       ├── worker.ts                         # Temporal Worker on taskQueue "hotel-search-queue"
│   │       ├── workflows.ts                      # compareHotelRatesWorkflow
│   │       └── activities.ts                     # fetchSupplierA & fetchSupplierB
│   └── tests/
│       ├── unit/rateComparator.test.ts           # 6 unit tests for rate selection & tie-breaking
│       └── workflow/hotelComparison.workflow.test.ts # 10 Temporal time-skipping workflow tests
└── frontend/
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts                            # Vite dev server (:5173)
    ├── index.html
    └── src/
        ├── App.tsx                               # Search lifecycle state, AbortController, error/result rendering
        ├── api/hotelApi.ts                       # Fetch wrapper for POST /api/search-hotels
        ├── types/hotel.ts                        # Frontend TypeScript types
        ├── data/hotelVisuals.ts                  # Illustrative hotel photography + deterministic mapping
        ├── styles/theme.css                      # Responsive editorial styling
        └── components/
            ├── Header.tsx                        # Brand header ("Vespera Stays — Powered by Temporal")
            ├── HeroCarousel.tsx                  # 4-slide auto-advancing hero carousel with controls
            ├── SearchForm.tsx                    # City, check-in, check-out, city pills, scenario selector
            ├── LoadingState.tsx                  # Parallel supplier progress indicator + Cancel search button
            ├── ResultCard.tsx                    # Winning hotel name, supplier badge, per-night & total INR rate
            └── Photo.tsx                         # Image component with SVG/gradient fallback
```

---

## Setup & Running Locally

### Prerequisites
- **Node.js 18+** (tested on Node v22.15.0)
- **Temporal CLI** (`temporal`) on your `PATH` (or install via [Temporal CLI docs](https://docs.temporal.io/cli))

### 1. Install Dependencies

```bash
npm install
```

### 2. Start All Services (4 Terminals)

1. **Temporal Dev Server** (gRPC on `localhost:7233`, Web UI on `http://localhost:8233`):
   ```bash
   temporal server start-dev
   ```
2. **Backend API & Mock Suppliers** (`http://localhost:4000`):
   ```bash
   npm run api
   ```
3. **Temporal Worker** (polls `hotel-search-queue`):
   ```bash
   npm run worker
   ```
4. **Frontend Web App** (`http://localhost:5173`):
   ```bash
   npm run web
   ```

Open **http://localhost:5173** in your browser to search hotel rates, and **http://localhost:8233** to inspect workflow execution histories, activity retries, and cancellation events in the Temporal Web UI.

---

## API & Mock Supplier Endpoints

### `POST /api/search-hotels`
Validates input (`city` non-empty, valid `YYYY-MM-DD` dates with `checkOut > checkIn`) and runs `compareHotelRatesWorkflow`.

**Request body:**
```json
{
  "city": "Goa",
  "checkIn": "2027-01-01",
  "checkOut": "2027-01-03",
  "scenario": "normal"
}
```
Supported `scenario` values: `"normal"` | `"slow"` | `"flaky"` | `"empty"` | `"fail"`.

**Responses:**
- `200 OK` (Found): `{ "status": "FOUND", "hotel": { "hotelId": "goa-1", "name": "Alila Diwa Goa", "price": 13800, "supplier": "Supplier B" } }`
- `200 OK` (Empty): `{ "status": "NOT_FOUND", "message": "No hotels found" }`
- `400 Bad Request`: `{ "status": "ERROR", "message": "Enter a city and a check-out date after check-in." }`
- `502 Bad Gateway` (Both suppliers failed / workflow error): `{ "status": "ERROR", "message": "We could not get rates from the suppliers. Please try again." }`

### `GET /supplierA/hotels` and `GET /supplierB/hotels`
Query params: `city` (default `Goa`), `behavior`, `requestId` (default `manual`).

| `behavior` | Simulated Behavior |
|---|---|
| *(omitted)* | Normal response (`600 ms` for Supplier A, `900 ms` for Supplier B) |
| `delay` | Slow response (`1800 ms`, within 5s timeout) |
| `timeout` | Stalls for `15000 ms` (triggers 5s workflow timeout & activity cancellation) |
| `empty` | Returns `[]` immediately |
| `error` | Returns HTTP `500` immediately |
| `flaky` | Returns HTTP `500` for attempts `1` and `2` (tracked per `supplier:requestId`), succeeds on attempt `3` |

Manual check example:
```bash
curl "http://localhost:4000/supplierA/hotels?city=Goa&behavior=error"
```

---

## Testing & Scenario Coverage

Run the full Jest test suite (unit tests + Temporal time-skipping workflow tests; the first run downloads Temporal's test server binary so internet access is required once):

```bash
npm test
```

> **Note:** On Node.js 20+, Jest runs with `--experimental-vm-modules` (configured in `backend/package.json`) so `@temporalio/worker` can dynamically load its webpack workflow bundler inside tests.

### Test Matrix (16/16 Tests)

| Category | Scenario | Unit Test (`rateComparator.test.ts`) | Workflow Test (`hotelComparison.workflow.test.ts`) | Interactive UI Scenario |
|---|---|---|---|---|
| Basic | Supplier A cheaper | `A cheaper` | `1 A cheaper` | City: `Paris` (`Normal`) |
| Basic | Supplier B cheaper | `B cheaper` | `2 B cheaper` | City: `Goa` (`Normal`) |
| Basic | Tie-break (deterministic) | `tie goes to A`, `tie within supplier` | `3 tie picks A` | City: `Zurich` (`Normal`) |
| Basic | Supplier A fails, B succeeds | — | `4 A fails` | — |
| Basic | Both suppliers fail | — | `5 both fail` | `Both fail` |
| Basic | One returns empty | `one empty` | `6 one empty` | — |
| Basic | Both return empty | `both empty` | `7 both empty` | `Empty results` |
| Advanced | Supplier >5s (cancelled) | — | `8 slow supplier is cancelled` | `Supplier A slower than 5s` |
| Advanced | Supplier A fails 2x, succeeds on 3rd | — | `9 A succeeds on attempt 3` | `Supplier A fails twice` |
| Advanced | User cancels mid-way | — | `10 user cancels mid-way` | `Supplier A slower than 5s` + **Cancel search** |

### Build & Type-Check Commands

```bash
# Type-check backend
npx tsc -p backend/tsconfig.json --noEmit

# Type-check and build frontend
npm run build -w frontend
```

---

## Limitations & Assumptions

- **Mock Pricing:** Rates are static mock values in INR per night; check-in/check-out dates affect total stay cost calculation (`price * nights`) but do not alter nightly rates.
- **Empty + Error Behavior:** If one supplier fails/times out and the other returns `[]`, the workflow resolves with `{ status: "NOT_FOUND", message: "No hotels found" }` rather than failing.
- **Retry Budget:** The `5s` `CancellationScope` timeout covers all retry attempts for a supplier (`500 ms` + `1000 ms` backoffs + request latency).
- **In-Memory State & Local Dev:** Flaky attempt counters are stored in Express server memory; there is no authentication, database persistence, or rate limiting. CORS (`http://localhost:5173`) and API URL (`http://localhost:4000`) assume local development.
- **Images:** Hotel cards use illustrative Unsplash photography with a built-in SVG/gradient fallback when offline.
