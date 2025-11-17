import { useEffect, useMemo, useState } from 'react';

const MAX_CHUNKS = 64;

const getWebSocketUrl = (jobId) => {
  const base = process.env.REACT_APP_WS_BASE_URL || 'ws://localhost:8001';
  return `${base}/ws/jobs/${jobId}`;
};

const useWebSocketStream = (jobId) => {
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');
  const [chunks, setChunks] = useState([]);

  useEffect(() => {
    if (!jobId) {
      setChunks([]);
      setStatus('idle');
      setError('');
      return undefined;
    }

    const url = getWebSocketUrl(jobId);
    const ws = new WebSocket(url);
    ws.binaryType = 'arraybuffer';
    setStatus('connecting');

    ws.onopen = () => setStatus('connected');

    ws.onmessage = (event) => {
      if (typeof event.data === 'string') {
        try {
          const payload = JSON.parse(event.data);
          if (payload.status === 'complete') {
            setStatus('complete');
          } else if (payload.status === 'error') {
            setError(payload.message);
            setStatus('error');
          }
        } catch (err) {
          // Ignore malformed JSON control frames
        }
        return;
      }

      const buffer = event.data;
      const floatArray = Array.from(new Float32Array(buffer));
      setChunks((prev) => [...prev.slice(-MAX_CHUNKS + 1), floatArray]);
    };

    ws.onerror = () => {
      setStatus('error');
      setError('WebSocket error. Check websocket_server.');
    };

    ws.onclose = () => {
      setStatus((prev) => (prev === 'complete' ? 'complete' : 'closed'));
    };

    return () => {
      ws.close();
    };
  }, [jobId]);

  const memoChunks = useMemo(() => chunks, [chunks]);

  return { status, error, chunks: memoChunks };
};

export default useWebSocketStream;
