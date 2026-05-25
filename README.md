# URL Health Monitor

A simple full-stack URL health monitor with a React UI, Express API, Axios HTTP checks, and SQLite persistence.

## Features

- Enter a list of URLs, one per line.
- Backend checks each URL with Axios and a 10 second timeout.
- Displays UP/DOWN status, response time, and HTTP status code.
- Saves every check to SQLite.
- Shows recent check history.
- Shows uptime percentage and average response time per URL.

## Run locally

```bash
npm install
npm run dev
```

- Frontend: http://localhost:5173
- Backend API: http://localhost:4000

## Run with Docker

```bash
docker build -t url-health-monitor .
docker run --name url-health-monitor-demo -p 8080:4000 -v url-health-data:/app/data url-health-monitor
```

- Docker demo: http://localhost:8080
- SQLite data is stored in the `url-health-data` Docker volume.

## API endpoints

- `POST /api/check` with `{ "urls": ["https://example.com"] }`
- `GET /api/history`
- `GET /api/metrics`
