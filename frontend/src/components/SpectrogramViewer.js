import React, { useMemo } from 'react';
import DeckGL from '@deck.gl/react';
import { HeatmapLayer } from '@deck.gl/aggregation-layers';

const INITIAL_VIEW_STATE = {
  longitude: 0,
  latitude: 0,
  zoom: 0,
  minZoom: 0,
  maxZoom: 15,
  pitch: 0,
  bearing: 0,
};

const SpectrogramViewer = ({ jobId, status, error, chunks }) => {
  const heatmapData = useMemo(() => {
    const data = [];
    chunks.forEach((chunk, timeIndex) => {
      chunk.forEach((value, freqIndex) => {
        data.push({
          position: [timeIndex, freqIndex],
          weight: value,
        });
      });
    });
    return data;
  }, [chunks]);

  const layers = [
    new HeatmapLayer({
      id: 'spectrogram-heatmap',
      data: heatmapData,
      getPosition: (d) => d.position,
      getWeight: (d) => d.weight,
      aggregation: 'SUM',
      radiusPixels: 30,
      intensity: 1,
      threshold: 0.01,
      colorRange: [
        [33, 102, 172, 25],
        [67, 147, 195, 80],
        [146, 197, 222, 120],
        [209, 229, 240, 160],
        [253, 219, 199, 200],
        [244, 165, 130, 255],
      ],
    }),
  ];

  if (!jobId) {
    return (
      <div className="card">
        <p>Submit a job to start streaming spectrogram data.</p>
      </div>
    );
  }

  return (
    <div className="card spectrogram-card">
      <div className="spectrogram-meta">
        <span className={`badge badge-${status?.toLowerCase() ?? 'pending'}`}>
          Stream: {status}
        </span>
        {error && <span className="form-error">{error}</span>}
      </div>
      <div className="spectrogram-canvas">
        {heatmapData.length === 0 ? (
          <p className="muted">Waiting for GPU stream…</p>
        ) : (
          <DeckGL
            initialViewState={{ ...INITIAL_VIEW_STATE, longitude: chunks.length / 2 }}
            controller
            layers={layers}
            style={{ width: '100%', height: '100%' }}
          />
        )}
      </div>
    </div>
  );
};

export default SpectrogramViewer;
