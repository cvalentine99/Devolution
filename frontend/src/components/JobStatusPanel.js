import React from 'react';

const JobStatusPanel = ({ jobId, status, recentJobs = [] }) => {
  return (
    <div className="card">
      {!jobId && <p>No active job. Submit an SDR file to begin processing.</p>}

      {jobId && (
        <div>
          <p className="job-meta">
            <span className="label">Active Job ID</span>
            <code>{jobId}</code>
          </p>
          <p className={`badge badge-${status.state?.toLowerCase() ?? 'pending'}`}>
            Current State: {status.state ?? 'PENDING'}
          </p>
          {status.info && <p className="muted">{status.info.status}</p>}
          {status.error && <p className="form-error">{status.error}</p>}
        </div>
      )}

      {recentJobs.length > 0 && (
        <div className="recent-jobs">
          <h3>Recent Jobs</h3>
          <ul>
            {recentJobs.map((job) => (
              <li key={job.job_id}>
                <span>{job.job_id}</span>
                <span className="muted">{job.status}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export default JobStatusPanel;
