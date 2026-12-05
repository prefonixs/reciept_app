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

export const RegisterPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [shopCode, setShopCode] = useState('');
  const [shopName, setShopName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!shopCode.trim()) {
      setError('Shop code is required.');
      return;
    }
    if (!phone.trim() && !email.trim()) {
      setError('Please provide at least a phone number or an email.');
      return;
    }
    if (pin.length < 4 || pin.length > 6) {
      setError('PIN must be 4 to 6 digits.');
      return;
    }

    setLoading(true);
    try {
      const { data } = await apiClient.post('/auth/register', {
        shopCode: shopCode.trim(),
        shopName: shopName.trim() || undefined,
        phone: phone.trim() || undefined,
        email: email.trim() || undefined,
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
      const msg = err.response?.data?.message || 'Registration failed.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Container maxWidth="xs" sx={{ py: 4 }}>
      <Card elevation={3}>
        <CardContent>
          <Typography variant="h5" align="center" gutterBottom sx={{ fontWeight: 700 }}>
            Register Shop
          </Typography>
          <Typography variant="body2" color="text.secondary" align="center" sx={{ mb: 3 }}>
            Create your shop account and PIN
          </Typography>

          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}

          <Box component="form" onSubmit={handleSubmit}>
            <Stack spacing={2}>
              <TextField
                label="Shop Code (unique)"
                value={shopCode}
                onChange={(e) => setShopCode(e.target.value)}
                fullWidth
                required
              />
              <TextField
                label="Shop Name (optional)"
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                fullWidth
              />
              <TextField
                label="Phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                fullWidth
                helperText="At least one of Phone or Email is required"
              />
              <TextField
                label="Email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                fullWidth
              />
              <Typography variant="subtitle2" align="center">
                Set 4–6 Digit PIN
              </Typography>
              <PinPad value={pin} onChange={setPin} disabled={loading} />
              <Button
                type="submit"
                variant="contained"
                size="large"
                fullWidth
                disabled={loading || pin.length < 4}
              >
                {loading ? 'Registering...' : 'Register'}
              </Button>
            </Stack>
          </Box>

          <Typography variant="body2" align="center" sx={{ mt: 3 }}>
            Already registered?{' '}
            <Link component={RouterLink} to="/login">
              Sign in
            </Link>
          </Typography>
        </CardContent>
      </Card>
    </Container>
  );
};
