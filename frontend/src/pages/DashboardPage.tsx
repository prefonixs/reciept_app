import React, { useState } from 'react';
import { Alert, Button, Card, CardContent, Stack, Typography } from '@mui/material';
import CameraAltIcon from '@mui/icons-material/CameraAlt';
import FingerprintIcon from '@mui/icons-material/Fingerprint';
import HistoryIcon from '@mui/icons-material/History';
import { useNavigate } from 'react-router-dom';
import { AppLayout } from '../components/common/AppLayout';
import { useAuth } from '../context/AuthContext';
import { isWebAuthnSupported, registerBiometric } from '../utils/webauthn';

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [bioMsg, setBioMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleEnableBiometric = async () => {
    if (!user) return;
    setBioMsg(null);
    try {
      await registerBiometric(user.userId, `${user.shopCode}-user`);
      setBioMsg({ type: 'success', text: 'Fingerprint login enabled for this device!' });
    } catch (err: any) {
      setBioMsg({ type: 'error', text: err.response?.data?.message || err.message || 'Failed to enable fingerprint.' });
    }
  };

  return (
    <AppLayout>
      <Stack spacing={3}>
        <Card>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Welcome, {user?.shopName}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Shop Code: <strong>{user?.shopCode}</strong>
            </Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <Button variant="contained" size="large" startIcon={<CameraAltIcon />} onClick={() => navigate('/new-bill')}>
                New Bill
              </Button>
              <Button variant="outlined" size="large" startIcon={<HistoryIcon />} onClick={() => navigate('/bills')}>
                Past Bills
              </Button>
              {isWebAuthnSupported() && (
                <Button variant="outlined" size="large" startIcon={<FingerprintIcon />} onClick={handleEnableBiometric}>
                  Enable Fingerprint
                </Button>
              )}
            </Stack>
            {bioMsg && (
              <Alert severity={bioMsg.type} sx={{ mt: 2 }}>
                {bioMsg.text}
              </Alert>
            )}
          </CardContent>
        </Card>
      </Stack>
    </AppLayout>
  );
};
