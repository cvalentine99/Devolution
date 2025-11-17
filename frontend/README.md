# Devolution Frontend

React-based frontend for the Devolution SDR Analysis Platform.

## Features

- **File Upload**: Submit I/Q data files for processing
- **Real-time Streaming**: WebSocket connection for live data updates
- **GPU-Accelerated Visualization**: Deck.gl for rendering millions of data points
- **Interactive Controls**: Zoom, pan, and analyze spectrograms

## Setup

```bash
npm install
npm start  # Development server
npm run build  # Production build
```

## Key Components

- **App.js**: Main application container
- **FileUpload**: Handle file submission to API
- **Spectrogram**: Deck.gl visualization component
- **useDataStream**: Custom React hook for WebSocket data

## Technology

- React 18
- Deck.gl (WebGL rendering)
- D3.js (UI elements, axes)
- SigPlot (SDR-specific visualizations)

## Development

The development server runs on `http://localhost:3000` and proxies API requests to the backend.
