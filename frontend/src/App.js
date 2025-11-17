import React, { useState } from 'react';
import FileUpload from './components/FileUpload';
import JobStatusPanel from './components/JobStatusPanel';
import SpectrogramViewer from './components/SpectrogramViewer';
import UsdrToolPanel from './components/UsdrToolPanel';
import useJobStatus from './hooks/useJobStatus';
import useWebSocketStream from './hooks/useWebSocketStream';

const App = () => {
  const [activeJobId, setActiveJobId] = useState(null);
  const [recentJobs, setRecentJobs] = useState([]);

  const jobStatus = useJobStatus(activeJobId);
  const streamState = useWebSocketStream(activeJobId);

  const handleJobSubmitted = (job) => {
    setActiveJobId(job.job_id);
    setRecentJobs((prev) => [job, ...prev].slice(0, 5));
  };

  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <h1>Devolution SDR Control Center</h1>
          <p>Upload SDR captures, run USDR tools, and monitor GPU-accelerated processing jobs.</p>
        </div>
      </header>

      <main className="app-grid">
        <section className="panel">
          <h2>1. Submit SDR Job</h2>
          <FileUpload onJobSubmitted={handleJobSubmitted} />
        </section>

        <section className="panel">
          <h2>2. Monitor Job Status</h2>
          <JobStatusPanel jobId={activeJobId} status={jobStatus} recentJobs={recentJobs} />
        </section>

        <section className="panel panel-wide">
          <h2>3. Real-Time Spectrogram</h2>
          <SpectrogramViewer
            jobId={activeJobId}
            status={streamState.status}
            error={streamState.error}
            chunks={streamState.chunks}
          />
        </section>

        <section className="panel panel-wide">
          <h2>USDR DM Create Tool</h2>
          <UsdrToolPanel />
        </section>
      </main>
    </div>
  );
};

export default App;
