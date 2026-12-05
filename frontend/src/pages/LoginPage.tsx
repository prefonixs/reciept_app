import React, { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Container,
  Link,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import apiClient from '../api/client';
import { useAuth } from '../context/AuthContext';
import { PinPad } from '../components/common/PinPad';
import FingerprintIcon from '@mui/icons-material/Fingerprint';
import { isWebAuthnSupported, loginWithBiometric } from '../utils/webauthn';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [shopCode, setShopCode] = useState('');
  const [contact, setContact] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!shopCode.trim() || !contact.trim() || pin.length !== 4) {
      setError('Please enter shop code, phone/email, and your 4-digit PIN.');
      return;
    }

    setLoading(true);
    try {
      const { data } = await apiClient.post('/auth/login/pin', {
        shopCode: shopCode.trim(),
        contact: contact.trim(),
        pin,
      });
      login(data.token, {
        userId: data.userId,
        tenantId: data.tenantId,
        shopCode: data.shopCode,
        shopName: data.shopName,
      });
      navigate('/');
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Login failed. Please try again.';
      setError(msg);
      setPin('');
    } finally {
      setLoading(false);
    }
  };

  const handleBiometricLogin = async () => {
    setError(null);
    if (!shopCode.trim() || !contact.trim()) {
      setError('Enter your shop code and phone/email first.');
      return;
    }
    setLoading(true);
    try {
      const data = await loginWithBiometric(shopCode.trim(), contact.trim());
      login(data.token, {
        userId: data.userId,
        tenantId: data.tenantId,
        shopCode: data.shopCode,
        shopName: data.shopName,
      });
      navigate('/');
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Fingerprint login failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Container maxWidth="xs" sx={{ py: 4 }}>
      <Card elevation={3}>
        <CardContent>
          <Typography variant="h5" align="center" gutterBottom sx={{ fontWeight: 700 }}>
            BillApp Login
          </Typography>
          <Typography variant="body2" color="text.secondary" align="center" sx={{ mb: 3 }}>
            Enter your shop details and PIN
          </Typography>

          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}

          <Box component="form" onSubmit={handleSubmit}>
            <Stack spacing={2}>
              <TextField
                label="Shop Code"
                value={shopCode}
                onChange={(e) => setShopCode(e.target.value)}
                fullWidth
                required
                autoComplete="organization"
              />
              <TextField
                label="Phone or Email"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                fullWidth
                required
                autoComplete="username"
              />
              <PinPad value={pin} onChange={setPin} disabled={loading} />
              <Button
                type="submit"
                variant="contained"
                size="large"
                fullWidth
                disabled={loading || pin.length < 4}
              >
                {loading ? 'Signing in...' : 'Sign In'}
              </Button>
              {isWebAuthnSupported() && (
                <Button
                  variant="outlined"
                  size="large"
                  fullWidth
                  startIcon={<FingerprintIcon />}
                  onClick={handleBiometricLogin}
                  disabled={loading}
                >
                  Use Fingerprint
                </Button>
              )}
            </Stack>
          </Box>

          <Typography variant="body2" align="center" sx={{ mt: 3 }}>
            New shop?{' '}
            <Link component={RouterLink} to="/register">
              Register here
            </Link>
          </Typography>
        </CardContent>
      </Card>
    </Container>
  );
};
