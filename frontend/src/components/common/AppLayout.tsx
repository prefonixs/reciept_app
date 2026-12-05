import React, { useState } from 'react';
import { AppBar, Box, IconButton, Snackbar, Toolbar, Tooltip, Typography } from '@mui/material';
import FingerprintIcon from '@mui/icons-material/Fingerprint';
import LogoutIcon from '@mui/icons-material/Logout';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import { useAuth } from '../../context/AuthContext';
import { isWebAuthnSupported, registerBiometric } from '../../utils/webauthn';

interface AppLayoutProps {
  title?: string;
  children: React.ReactNode;
}

export const AppLayout: React.FC<AppLayoutProps> = ({ title, children }) => {
  const { user, logout } = useAuth();
  const storageKey = user ? `biometric_enabled_${user.userId}` : '';
  const [bioEnabled, setBioEnabled] = useState<boolean>(() =>
    storageKey ? localStorage.getItem(storageKey) === 'true' : false
  );
  const [snackMsg, setSnackMsg] = useState<string | null>(null);

  const handleEnableBiometric = async () => {
    if (!user) return;
    try {
      await registerBiometric(user.userId, `${user.shopCode}-user`);
      localStorage.setItem(storageKey, 'true');
      setBioEnabled(true);
      setSnackMsg('Fingerprint login enabled!');
    } catch (err: any) {
      setSnackMsg(err.response?.data?.message || err.message || 'Failed to enable fingerprint.');
    }
  };

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', bgcolor: 'grey.50' }}>
      <AppBar position="sticky">
        <Toolbar>
          <ReceiptLongIcon sx={{ mr: 1.5 }} />
          <Typography variant="h6" sx={{ flexGrow: 1 }} noWrap>
            {title || user?.shopName || 'BillApp'}
          </Typography>
          {user && isWebAuthnSupported() && !bioEnabled && (
            <Tooltip title="Enable Fingerprint Login">
              <IconButton color="inherit" onClick={handleEnableBiometric} aria-label="Enable Fingerprint">
                <FingerprintIcon />
              </IconButton>
            </Tooltip>
          )}
          {user && (
            <Tooltip title="Logout">
              <IconButton color="inherit" onClick={logout} aria-label="Logout">
                <LogoutIcon />
              </IconButton>
            </Tooltip>
          )}
        </Toolbar>
      </AppBar>
      <Box component="main" sx={{ flexGrow: 1, p: { xs: 2, sm: 3 }, maxWidth: 960, width: '100%', mx: 'auto' }}>
        {children}
      </Box>
      <Snackbar
        open={!!snackMsg}
        autoHideDuration={3500}
        onClose={() => setSnackMsg(null)}
        message={snackMsg}
      />
    </Box>
  );
};
