const API_BASE_URL = process.env.REACT_APP_API_BASE_URL || 'http://localhost:5000';

const handleResponse = async (response) => {
  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || 'API request failed');
  }
  return response.json();
};

export const submitJob = async (formData) => {
  const response = await fetch(`${API_BASE_URL}/api/jobs`, {
    method: 'POST',
    body: formData,
  });
  return handleResponse(response);
};

export const getJobStatus = async (jobId, options = {}) => {
  const response = await fetch(`${API_BASE_URL}/api/jobs/${jobId}`, {
    method: 'GET',
    signal: options.signal,
  });
  return handleResponse(response);
};

export const runUsdrTool = async (payload) => {
  const response = await fetch(`${API_BASE_URL}/api/tools/usdr-dm-create`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  return handleResponse(response);
};
