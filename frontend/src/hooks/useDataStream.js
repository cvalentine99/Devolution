import { useCallback, useEffect, useRef, useState } from 'react';

const MAX_FRAMES = 512;
const defaultWsBase = typeof window !== 'undefined'
  ? `${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${window.location.host}`
  : 'ws://localhost:8001';

const useDataStream = (jobId) => {
  const [chunks, setChunks] = useState([]);
  const [status, setStatus] = useState('idle');
  const [lastUpdated, setLastUpdated] = useState(null);
  const socketRef = useRef(null);

  const resetStream = useCallback(() => {
    setChunks([]);
    setStatus('idle');
    setLastUpdated(null);
    if (socketRef.current) {
      socketRef.current.close();
      socketRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!jobId) {
      resetStream();
      return undefined;
    }

    const wsBase = process.env.REACT_APP_WS_BASE_URL || defaultWsBase;
    const socket = new WebSocket(`${wsBase}/ws/jobs/${jobId}`);
    socket.binaryType = 'arraybuffer';
    socketRef.current = socket;

    socket.onopen = () => setStatus('streaming');

    socket.onmessage = (event) => {
      if (typeof event.data === 'string') {
        try {
          const payload = JSON.parse(event.data);
          if (payload.status === 'complete') {
            setStatus('complete');
          } else if (payload.status === 'error') {
            setStatus('error');
          }
        } catch (err) {
          console.warn('Non JSON payload:', event.data);
        }
        return;
      }

      if (event.data instanceof Blob) {
        event.data.arrayBuffer().then((buffer) => {
          const floatArray = new Float32Array(buffer);
          setChunks((prev) => {
            const next = [...prev, floatArray];
            if (next.length > MAX_FRAMES) {
              next.splice(0, next.length - MAX_FRAMES);
            }
            return next;
          });
          setLastUpdated(Date.now());
        });
      } else if (event.data instanceof ArrayBuffer) {
        const floatArray = new Float32Array(event.data);
        setChunks((prev) => {
          const next = [...prev, floatArray];
          if (next.length > MAX_FRAMES) {
            next.splice(0, next.length - MAX_FRAMES);
          }
          return next;
        });
        setLastUpdated(Date.now());
      }
    };

    socket.onerror = () => setStatus('error');
    socket.onclose = () => {
      setStatus((current) => (current === 'complete' ? current : 'idle'));
    };

    return () => {
      socket.close();
      socketRef.current = null;
    };
  }, [jobId, resetStream]);

  return { chunks, status, resetStream, lastUpdated };
};

export default useDataStream;
