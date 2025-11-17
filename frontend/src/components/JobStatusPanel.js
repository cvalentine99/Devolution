import React, { useEffect, useMemo, useState } from 'react';
import { fetchJobStatus } from '../utils/api';
import './JobStatusPanel.css';

const POLL_INTERVAL_MS = 2000;

const JobStatusPanel = ({ jobId, onStatus }) => {
  const [status, setStatus] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let intervalId;
    let cancelled = false;

    const poll = async () => {
      if (!jobId) {
        setStatus(null);
        return;
      }

      try {
        const response = await fetchJobStatus(jobId);
        if (!cancelled) {
          setStatus(response);
          setError(null);
          onStatus?.(response);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message);
        }
      }
    };

    poll();
    intervalId = setInterval(poll, POLL_INTERVAL_MS);

    return () => {
      cancelled = true;
      clearInterval(intervalId);
    };
  }, [jobId, onStatus]);

  const statusSummary = useMemo(() => {
    if (!status) {
      return 'Awaiting job submission…';
    }
    if (status.state === 'SUCCESS') {
      return status.result?.message || 'Processing completed.';
    }
    if (status.state === 'PROGRESS') {
      return status.info?.status || 'GPU pipeline running…';
    }
    return status.state;
  }, [status]);

  return (
    <div className="status-panel">
      <dl>
        <div>
          <dt>Job ID</dt>
          <dd>{jobId || '—'}</dd>
        </div>
        <div>
          <dt>State</dt>
          <dd className={`badge ${status?.state?.toLowerCase()}`}>{status?.state || 'IDLE'}</dd>
        </div>
        <div>
          <dt>Details</dt>
          <dd>{statusSummary}</dd>
        </div>
        {status?.result?.shape && (
          <div>
            <dt>Spectrogram shape</dt>
            <dd>{status.result.shape.join(' × ')}</dd>
          </div>
        )}
      </dl>
      {error && <p className="status-error">{error}</p>}
    </div>
  );
};

export default JobStatusPanel;
