# HotelRadar

HotelRadar compares hotel rates from two mock suppliers and shows the cheapest option. The frontend uses React and TypeScript. The backend uses Node.js, Express and the Temporal TypeScript SDK.

**Live demo:** https://hotelradar.onrender.com

## How it works

1. The user selects a city and enters the arrival and departure dates.
2. The backend validates the input and starts a Temporal workflow.
3. The workflow calls both supplier APIs in parallel through separate activities.
4. Each supplier has 5 seconds to respond. Failed requests can be retried up to a total of 3 attempts with exponential backoff within that time.
5. The workflow compares the available rates and returns the cheapest hotel.

If one supplier fails or takes too long, the workflow uses the other supplier's result if available. Equal prices favor Supplier A. If the user cancels the search, the backend requests cancellation of the workflow and its running activities.

## Project structure

* `frontend/`: React homepage, destination search and results page.
* `backend/`: Express API, Temporal workflow, worker, supplier APIs and tests.
* `Dockerfile` and `compose.yaml`: Local and container setup.
* `render.yaml`: Render deployment configuration.

## Run locally

### With Docker

Install Docker with Compose and run this from the project root:

```bash
docker compose up --build
```

Open http://localhost:3001 for the application and http://localhost:8233 for the Temporal UI.

Docker starts the frontend, backend, worker and local Temporal server. No cloud account is required.

To stop everything:

```bash
docker compose down
```

### Without Docker

Install Node.js 22 or newer and the [Temporal CLI](https://docs.temporal.io/cli).

```bash
npm ci
```

Run the following commands in separate terminals from the project root:

* `temporal server start-dev`: Temporal server
* `npm run dev:backend`: Express API
* `npm run dev:worker`: Temporal worker
* `npm run dev:frontend`: React frontend

Open http://localhost:5173.

## API

`POST /api/search-hotels`

Example JSON request body:

```json
{
  "city": "New Delhi",
  "checkIn": "2027-01-10",
  "checkOut": "2027-01-12"
}
```

The response contains the hotel ID, hotel name, nightly price, currency and supplier. Indian destinations use INR and international destinations use USD. Invalid input returns 400, no hotels returns 404 and unavailable supplier results return 502. Workflow or service errors return 503.

The two mock supplier endpoints are:

* `GET /supplierA/hotels`
* `GET /supplierB/hotels`

To simulate different supplier responses, pass `scenarioA` or `scenarioB` in the search request.

* `normal`: Rates based on the selected city
* `cheap`: Lower rates
* `tie`: Equal rates when set for both suppliers
* `error`: Server error
* `empty`: No hotels
* `slow`: Responds after 8 seconds
* `timeout`: Simulated timeout after 30 seconds
* `flaky`: Fails twice before succeeding
* `malformed`: Invalid response

The workflow cancels slow supplier activities at the 5 second limit.

## Tests

```bash
npm ci
npm test
```

The tests use the Node.js test runner and the Temporal testing SDK. They cover:

* Supplier A or B returning the cheapest rate and both returning equal rates.
* One or both suppliers failing or returning empty results.
* Slow suppliers, timeouts and retries.
* User cancellation and API validation.

The workflow tests use a real Temporal test server and the mock HTTP endpoints. The test server is downloaded on the first run.

## Deployment

The application runs on Render using Docker. The frontend, API and worker run in a single service while Temporal Cloud hosts the Temporal server.

To deploy another instance, create a Blueprint on Render using `render.yaml` and provide these Temporal Cloud environment variables:

* `TEMPORAL_ADDRESS`
* `TEMPORAL_NAMESPACE`
* `TEMPORAL_API_KEY`

Keep the API key out of Git. The health check endpoint is `/health`.

## Limitations

* Hotel data and prices are mocked. Rates vary by city but not by travel dates. Rates use fixed amounts in each currency rather than a live exchange rate. Hotel and destination photography is illustrative. There is no live inventory or booking.
* Prices are per night rather than for the entire stay.
* If one supplier fails and the other returns no hotels, the search returns an error since the results are incomplete.
* The free Render service can sleep when idle, so the first request may take longer.
