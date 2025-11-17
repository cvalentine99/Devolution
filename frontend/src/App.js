import React, { useMemo, useState } from 'react';
import FileUpload from './components/FileUpload';
import JobStatusPanel from './components/JobStatusPanel';
import SpectrogramCanvas from './components/SpectrogramCanvas';
import DataStreamSummary from './components/DataStreamSummary';
import useDataStream from './hooks/useDataStream';
import './styles/App.css';

const App = () => {
  const [jobId, setJobId] = useState(null);
  const [jobMeta, setJobMeta] = useState(null);
  const { chunks, status: streamStatus, resetStream, lastUpdated } = useDataStream(jobId);

  const infoPanel = useMemo(() => ({
    jobId,
    status: jobMeta?.state ?? 'IDLE',
    result: jobMeta?.result,
    info: jobMeta?.info,
  }), [jobId, jobMeta]);

  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <p className="app-tagline">GPU-Accelerated SDR Analysis</p>
          <h1>Devolution Control Room</h1>
        </div>
        <div className="header-meta">
          <span className="chip">4090 VRAM Pipeline</span>
          <span className="chip">49× API Workers</span>
          <span className="chip">Float32 Mandate</span>
        </div>
      </header>

      <main className="app-grid">
        <section className="panel panel-form">
          <h2>1 · Upload I/Q Capture</h2>
          <FileUpload
            onJobSubmitted={(payload) => {
              setJobId(payload.job_id);
              setJobMeta({ state: 'SUBMITTED', ...payload });
              resetStream();
            }}
          />
        </section>

        <section className="panel panel-status">
          <h2>2 · Job Telemetry</h2>
          <JobStatusPanel
            jobId={jobId}
            onStatus={(next) => setJobMeta(next)}
          />
        </section>

        <section className="panel panel-stream">
          <div className="panel-heading">
            <div>
              <h2>3 · Real-Time Spectrogram</h2>
              <p className="panel-subtitle">Streaming via Redis ⟶ WebSocket ⟶ Canvas</p>
            </div>
            <div>
              <DataStreamSummary
                chunkCount={chunks.length}
                status={streamStatus}
                lastUpdated={lastUpdated}
              />
            </div>
          </div>
          <SpectrogramCanvas
            frames={chunks}
            streamState={streamStatus}
          />
        </section>

        <section className="panel panel-info">
          <h2>Pipeline Overview</h2>
          <div className="pipeline-grid">
            <div>
              <h3>Capture Ingest</h3>
              <p>Uploads land on NVMe, buffered inside 128GB DDR5, then streamed into CUDA kernels.</p>
            </div>
            <div>
              <h3>GPU DSP</h3>
              <p>CuPy + cupyx.scipy.signal execute FFT/STFT pipelines fully in float32/complex64.</p>
            </div>
            <div>
              <h3>Inference</h3>
              <p>Triton-ready tensors stay on VRAM; inference responses are multiplexed into Redis channels.</p>
            </div>
            <div>
              <h3>Visualization</h3>
              <p>Client renders via WebGL and Canvas for millions of bins with minimal CPU overhead.</p>
            </div>
          </div>
        </section>
      </main>

      <footer className="app-footer">
        <span>Built for RTX 4090 · CUDA 12.8 · Redis streaming bus</span>
        {infoPanel.jobId && (
          <span className="footer-job">Active job: {infoPanel.jobId}</span>
        )}
      </footer>
    </div>
  );
};

export default App;
