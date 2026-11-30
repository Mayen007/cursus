# Application tracker and CV tailoring

A full-stack job application tracker for organizing opportunities, tracking application progress,
and tailoring CVs to specific job descriptions.

## Requirements

- Node.js 20 or later
- npm
- MongoDB running locally or a MongoDB Atlas connection string

## Setup

Install all workspace dependencies from the repository root:

```sh
npm install
```

Copy `server/.env.example` to `server/.env` and set `MONGODB_URI` to your MongoDB connection
string. The `CLIENT_ORIGIN` value must match the client URL origin; the server normalizes a
trailing slash. Copy `client/.env.example` to
`client/.env` only if the server uses a different URL than `http://localhost:5000`; set
`VITE_SERVER_URL` to the server's origin (for example, `https://api.example.com`).

For MongoDB Atlas, confirm the cluster is running and add your current public IP address to
**Network Access** in Atlas. Your network must allow outbound connections to MongoDB. Avoid
allowing access from all IP addresses except as a short-lived diagnostic step.

## Run

```sh
npm run dev
```

- Client: http://localhost:5173
- Server: http://localhost:5000
- Server status: http://localhost:5000
- Health check: http://localhost:5000/api/health

The server connects to MongoDB before it starts listening. The health endpoint does not query
MongoDB. The client calls the server's root URL directly; CORS allows only the configured
`CLIENT_ORIGIN`.

## Hosted deployment

For Netlify, use the repository root as the base directory, build with `npm ci && npm run build -w
client`, and publish `client/dist`. The `client/public/_redirects` rule preserves React Router
routes on direct navigation and refresh. Set `VITE_SERVER_URL` to the Render API origin.

For Render, use the repository root as the root directory, build with `npm ci`, and start with
`npm run start --workspace=@cursus/server`. Configure `MONGODB_URI`, `JWT_SECRET`, and
`CLIENT_ORIGIN` in the service environment. Set `CLIENT_ORIGIN` to the Netlify site origin; do not
include a path. Add `AI_API_KEY` only when external AI rewriting is intended.

## Project layout

```text
client/       React, Vite, Tailwind CSS, React Router
server/       Express API, Mongoose models, middleware, and tests
docs/         Product requirements, API contract, decisions, and tailoring specification
shared/       Shared application-status constants
```

## Commands

```sh
npm run check    # lint, tests, and production build
npm run lint:fix
npm run format
npm test
```

Build the client with `npm run build -w client`, or start the server with
`npm run start -w server`.

The MongoDB-backed system test uses a dedicated test database. Set `TEST_MONGODB_URI` to a
disposable MongoDB database, then run `npm run test:system -w server`. The test deletes only
records belonging to accounts it creates.

See [docs/API.md](./docs/API.md) for implemented and planned API routes.
