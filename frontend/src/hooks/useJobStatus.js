import { useEffect, useState } from 'react';
import { getJobStatus } from '../utils/api';

const POLL_INTERVAL_MS = 2000;

const defaultState = {
  state: null,
  info: null,
  result: null,
  error: null,
};

const useJobStatus = (jobId, interval = POLL_INTERVAL_MS) => {
  const [status, setStatus] = useState(defaultState);

  useEffect(() => {
    if (!jobId) {
      setStatus(defaultState);
      return undefined;
    }

    let isMounted = true;
    const controller = new AbortController();

    const poll = async () => {
      try {
        const response = await getJobStatus(jobId, { signal: controller.signal });
        if (isMounted) {
          setStatus(response);
        }
      } catch (error) {
        if (isMounted) {
          setStatus((prev) => ({ ...prev, error: error.message }));
        }
      }
    };

    poll();
    const timer = setInterval(poll, interval);

    return () => {
      isMounted = false;
      controller.abort();
      clearInterval(timer);
    };
  }, [jobId, interval]);

  return status;
};

export default useJobStatus;
