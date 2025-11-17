# Devolution Frontend

React-based control plane for the Devolution SDR Analysis Platform. The app lets operators upload large I/Q captures, monitor GPU-accelerated Celery jobs, stream spectrogram data in real time, and invoke the `usdr_dm_create` tool without leaving the dashboard.

## Features

- **File Upload Pipeline** – Streams captures to `/api/jobs` and immediately surfaces the returned job identifier.
- **Live Job Telemetry** – Polls `/api/jobs/{job_id}` for Celery progress updates and surfaces errors inline.
- **WebSocket Spectrogram Viewer** – Subscribes to `ws://<host>:8001/ws/jobs/{job_id}` and renders the streamed float32 columns via Deck.gl's `HeatmapLayer`.
- **USDR Tool Integration** – Runs `usdr_dm_create` by calling the backend adapter at `/api/tools/usdr-dm-create`.

## Getting Started

```bash
cd frontend
npm install
npm start
```

The development server runs on `http://localhost:3000`. Set `REACT_APP_API_BASE_URL` and `REACT_APP_WS_BASE_URL` if the backend lives on a different host.

## Key Files

| File | Purpose |
| --- | --- |
| `src/App.js` | Layout shell that wires the four major panels together. |
| `src/components/FileUpload.js` | Handles multipart uploads. |
| `src/components/JobStatusPanel.js` | Shows current Celery state and recent jobs. |
| `src/components/SpectrogramViewer.js` | Deck.gl visualization for streaming data. |
| `src/components/UsdrToolPanel.js` | Form wrapper for `usdr_dm_create`. |
| `src/hooks/useJobStatus.js` | Polls the REST endpoint. |
| `src/hooks/useWebSocketStream.js` | Maintains the streaming buffer. |
| `src/utils/api.js` | Centralized REST helpers. |

## Tooling Notes

- Uses React 18 + `react-scripts` for quick iteration.
- Deck.gl (aggregation layers) renders the spectrogram heatmap.
- Styling lives in `src/styles.css` and leans on CSS Grid for layout.

## Running Tests

```bash
npm test
```

(Requires dependencies installed via `npm install`.)
