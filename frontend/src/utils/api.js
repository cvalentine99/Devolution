const defaultApiBase = typeof window !== 'undefined'
  ? `${window.location.origin}`
  : '';

export const API_BASE_URL = process.env.REACT_APP_API_BASE_URL || defaultApiBase;

const handleResponse = async (response) => {
  if (!response.ok) {
    const error = await response.text();
    throw new Error(error || 'Request failed');
  }
  return response.json();
};

export const uploadIqCapture = async (file) => {
  const formData = new FormData();
  formData.append('file', file);

  const response = await fetch(`${API_BASE_URL}/api/jobs`, {
    method: 'POST',
    body: formData,
  });

  return handleResponse(response);
};

export const fetchJobStatus = async (jobId) => {
  if (!jobId) {
    return null;
  }

  const response = await fetch(`${API_BASE_URL}/api/jobs/${jobId}`);
  return handleResponse(response);
};
