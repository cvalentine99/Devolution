import React from 'react';
import './DataStreamSummary.css';

const formatTimestamp = (timestamp) => {
  if (!timestamp) return '—';
  return new Date(timestamp).toLocaleTimeString();
};

const DataStreamSummary = ({ chunkCount, status, lastUpdated }) => (
  <div className="stream-summary">
    <div>
      <span className="label">Chunks</span>
      <strong>{chunkCount}</strong>
    </div>
    <div>
      <span className="label">Stream</span>
      <strong className={`state ${status}`}>{status}</strong>
    </div>
    <div>
      <span className="label">Last packet</span>
      <strong>{formatTimestamp(lastUpdated)}</strong>
    </div>
  </div>
);

export default DataStreamSummary;
