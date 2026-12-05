import React, { useEffect, useState } from 'react';
import { Alert, CircularProgress, Snackbar } from '@mui/material';
import apiClient from '../../api/client';

export const ServerWakeupBanner: React.FC = () => {
  const [status, setStatus] = useState<'checking' | 'waking' | 'ready' | 'error'>('checking');

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      if (!cancelled) setStatus((prev) => (prev === 'checking' ? 'waking' : prev));
    }, 1500);

    apiClient
      .get('/health', { timeout: 120000 })
      .then(() => {
        if (!cancelled) setStatus('ready');
      })
      .catch(() => {
        if (!cancelled) setStatus('error');
      })
      .finally(() => clearTimeout(timer));

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, []);

  if (status === 'checking' || status === 'ready') return null;

  return (
    <Snackbar open anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
      {status === 'waking' ? (
        <Alert
          severity="info"
          icon={<CircularProgress size={18} color="inherit" />}
          sx={{ alignItems: 'center' }}
        >
          Waking up server... (can take ~1–2 min on free tier)
        </Alert>
      ) : (
        <Alert severity="warning" onClose={() => setStatus('ready')}>
          Server is still starting or unreachable.
        </Alert>
      )}
    </Snackbar>
  );
};
