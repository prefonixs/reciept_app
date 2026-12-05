import React from 'react';
import { Box, Button, Grid, Typography } from '@mui/material';
import BackspaceIcon from '@mui/icons-material/Backspace';

interface PinPadProps {
  value: string;
  onChange: (val: string) => void;
  maxLength?: number;
  disabled?: boolean;
}

export const PinPad: React.FC<PinPadProps> = ({
  value,
  onChange,
  maxLength = 4,
  disabled = false,
}) => {
  const handleDigit = (digit: string) => {
    if (disabled || value.length >= maxLength) return;
    onChange(value + digit);
  };

  const handleBackspace = () => {
    if (disabled || value.length === 0) return;
    onChange(value.slice(0, -1));
  };

  const handleClear = () => {
    if (disabled) return;
    onChange('');
  };

  return (
    <Box sx={{ width: '100%', maxWidth: 280, mx: 'auto' }}>
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'center',
          gap: 1.5,
          mb: 2,
          py: 1,
        }}
      >
        {Array.from({ length: maxLength }).map((_, idx) => (
          <Box
            key={idx}
            sx={{
              width: 14,
              height: 14,
              borderRadius: '50%',
              bgcolor: idx < value.length ? 'primary.main' : 'action.disabledBackground',
              transition: 'background-color 0.15s',
            }}
          />
        ))}
      </Box>

      <Grid container spacing={1}>
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
          <Grid size={4} key={digit}>
            <Button
              variant="outlined"
              fullWidth
              disabled={disabled}
              onClick={() => handleDigit(digit)}
              sx={{ py: 1.5, fontSize: '1.25rem', fontWeight: 600 }}
            >
              {digit}
            </Button>
          </Grid>
        ))}
        <Grid size={4}>
          <Button
            variant="text"
            fullWidth
            disabled={disabled}
            onClick={handleClear}
            sx={{ py: 1.5 }}
          >
            <Typography variant="button">Clear</Typography>
          </Button>
        </Grid>
        <Grid size={4}>
          <Button
            variant="outlined"
            fullWidth
            disabled={disabled}
            onClick={() => handleDigit('0')}
            sx={{ py: 1.5, fontSize: '1.25rem', fontWeight: 600 }}
          >
            0
          </Button>
        </Grid>
        <Grid size={4}>
          <Button
            variant="text"
            fullWidth
            disabled={disabled}
            onClick={handleBackspace}
            sx={{ py: 1.5 }}
            aria-label="Backspace"
          >
            <BackspaceIcon />
          </Button>
        </Grid>
      </Grid>
    </Box>
  );
};
