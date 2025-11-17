import React, { useState } from 'react';
import { uploadIqCapture } from '../utils/api';
import './FileUpload.css';

const FileUpload = ({ onJobSubmitted }) => {
  const [file, setFile] = useState(null);
  const [status, setStatus] = useState('idle');
  const [message, setMessage] = useState(null);

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!file) {
      setMessage('Select an I/Q file to continue.');
      return;
    }

    try {
      setStatus('uploading');
      setMessage('Uploading capture to gunicorn worker…');
      const response = await uploadIqCapture(file);
      setStatus('success');
      setMessage('Job submitted to Celery queue.');
      onJobSubmitted?.(response);
    } catch (err) {
      console.error(err);
      setStatus('error');
      setMessage(err.message || 'Upload failed');
    }
  };

  return (
    <form className="upload-form" onSubmit={handleSubmit}>
      <label className="file-input">
        <input
          type="file"
          accept=".iq,.bin,.npy,.dat"
          onChange={(event) => {
            setFile(event.target.files[0]);
            setMessage(null);
          }}
        />
        <span>{file ? file.name : 'Select wideband capture (up to 1GB)'}</span>
      </label>
      <button type="submit" className="primary" disabled={status === 'uploading'}>
        {status === 'uploading' ? 'Uploading…' : 'Submit to GPU Pipeline'}
      </button>
      {message && (
        <p className={`status ${status}`}>
          {message}
        </p>
      )}
    </form>
  );
};

export default FileUpload;
