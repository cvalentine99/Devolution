import React, { useEffect, useMemo, useRef } from 'react';
import './SpectrogramCanvas.css';

const MIN_DB = -120;
const MAX_DB = -20;

const palette = [
  [3, 7, 18],
  [15, 23, 42],
  [30, 64, 175],
  [37, 99, 235],
  [20, 184, 166],
  [163, 230, 53],
  [250, 204, 21],
  [249, 115, 22],
  [239, 68, 68],
];

const interpolateColor = (t) => {
  const idx = t * (palette.length - 1);
  const lower = Math.floor(idx);
  const upper = Math.min(palette.length - 1, Math.ceil(idx));
  const frac = idx - lower;
  const [r1, g1, b1] = palette[lower];
  const [r2, g2, b2] = palette[upper];
  return `rgb(${Math.round(r1 + (r2 - r1) * frac)}, ${Math.round(g1 + (g2 - g1) * frac)}, ${Math.round(b1 + (b2 - b1) * frac)})`;
};

const SpectrogramCanvas = ({ frames, streamState }) => {
  const canvasRef = useRef(null);

  const stats = useMemo(() => {
    const bins = frames[0]?.length || 0;
    return { bins, frames: frames.length };
  }, [frames]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const deviceRatio = window.devicePixelRatio || 1;
    const heightPx = 360;
    canvas.height = heightPx * deviceRatio;
    canvas.style.height = `${heightPx}px`;
    const widthPx = canvas.parentElement?.clientWidth || 800;
    canvas.width = widthPx * deviceRatio;
    canvas.style.width = '100%';

    const ctx = canvas.getContext('2d');
    ctx.scale(deviceRatio, deviceRatio);
    ctx.fillStyle = '#030712';
    ctx.fillRect(0, 0, widthPx, heightPx);

    if (!frames.length) {
      ctx.fillStyle = '#1f2937';
      ctx.font = '14px Inter, sans-serif';
      ctx.fillText('Awaiting stream…', 16, 28);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      return () => {};
    }

    const columns = Math.min(frames.length, Math.floor(widthPx / 2));
    const freqBins = frames[0].length;
    const columnWidth = widthPx / columns;
    const columnFrames = frames.slice(-columns);

    columnFrames.forEach((frame, columnIndex) => {
      const x = columnIndex * columnWidth;
      for (let i = 0; i < freqBins; i += 1) {
        const value = frame[i] || 1e-12;
        const db = 10 * Math.log10(value);
        const clamped = Math.max(MIN_DB, Math.min(MAX_DB, db));
        const normalized = (clamped - MIN_DB) / (MAX_DB - MIN_DB);
        ctx.fillStyle = interpolateColor(normalized);
        const y = heightPx - (i / freqBins) * heightPx;
        ctx.fillRect(x, y, columnWidth + 1, heightPx / freqBins + 1);
      }
    });

    ctx.setTransform(1, 0, 0, 1, 0, 0);

    return () => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    };
  }, [frames]);

  return (
    <div className="spectrogram-shell">
      <canvas ref={canvasRef} aria-label="Spectrogram visualization" />
      <div className="spectrogram-meta">
        <span>{stats.frames} frames · {stats.bins} bins</span>
        <span className={`state ${streamState}`}>{streamState}</span>
      </div>
    </div>
  );
};

export default SpectrogramCanvas;
