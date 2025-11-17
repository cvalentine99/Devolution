import React, { useState } from 'react';
import { submitJob } from '../utils/api';

const FileUpload = ({ onJobSubmitted }) => {
  const [file, setFile] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!file) {
      setError('Please choose an I/Q file to upload.');
      return;
    }

    const formData = new FormData();
    formData.append('file', file);

    try {
      setIsUploading(true);
      setError('');
      const response = await submitJob(formData);
      onJobSubmitted?.(response);
    } catch (err) {
      setError(err.message || 'Upload failed.');
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <form className="card" onSubmit={handleSubmit}>
      <label className="form-label" htmlFor="file-input">
        Select complex64 SDR capture
      </label>
      <input
        id="file-input"
        type="file"
        className="form-input"
        onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        disabled={isUploading}
      />
      <button className="btn" type="submit" disabled={isUploading}>
        {isUploading ? 'Uploading…' : 'Submit Job'}
      </button>
      {error && <p className="form-error">{error}</p>}
    </form>
  );
};

export default FileUpload;
