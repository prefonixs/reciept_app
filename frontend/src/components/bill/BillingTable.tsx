import React, { useMemo, useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Divider,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import SaveIcon from '@mui/icons-material/Save';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { ConfirmDialog } from '../common/ConfirmDialog';

export interface BillRowItem {
  id: string;
  itemDataUrl: string;
  qty: string;
  price: string;
  total: string;
}

interface BillingTableProps {
  initialRows: BillRowItem[];
  initialCustomerName?: string;
  initialDescription?: string;
  backLabel?: string;
  onBack: () => void;
  onSave: (payload: {
    customerName: string;
    description: string;
    items: BillRowItem[];
    grandTotal: number;
  }) => void;
  saving?: boolean;
}

export const BillingTable: React.FC<BillingTableProps> = ({
  initialRows,
  initialCustomerName = '',
  initialDescription = '',
  backLabel = 'Back to Crop',
  onBack,
  onSave,
  saving = false,
}) => {
  const [rows, setRows] = useState<BillRowItem[]>(initialRows);
  const [customerName, setCustomerName] = useState(initialCustomerName);
  const [description, setDescription] = useState(initialDescription);
  const [warnOpen, setWarnOpen] = useState(false);

  const handleQtyChange = (id: string, newQty: string) => {
    setRows((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;
        const q = parseFloat(newQty);
        const p = parseFloat(row.price);
        // If Price is filled, recalculate Total = Price * Qty
        const newTotal = !isNaN(p) && row.price !== '' && !isNaN(q) ? (p * q).toFixed(2) : row.total;
        return { ...row, qty: newQty, total: newTotal };
      })
    );
  };

  const handlePriceChange = (id: string, newPrice: string) => {
    setRows((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;
        const q = parseFloat(row.qty);
        const p = parseFloat(newPrice);
        const newTotal = newPrice !== '' && !isNaN(p) && !isNaN(q) ? (p * q).toFixed(2) : '';
        return { ...row, price: newPrice, total: newTotal };
      })
    );
  };

  const handleTotalChange = (id: string, newTotal: string) => {
    setRows((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;
        // Filling Total directly clears Price
        return { ...row, price: '', total: newTotal };
      })
    );
  };

  const grandTotal = useMemo(() => {
    return rows.reduce((sum, r) => {
      const t = parseFloat(r.total);
      return sum + (isNaN(t) ? 0 : t);
    }, 0);
  }, [rows]);

  const hasEmptyOrZeroRows = rows.some((r) => {
    const t = parseFloat(r.total);
    return isNaN(t) || t <= 0;
  });

  const handleSaveClick = () => {
    if (hasEmptyOrZeroRows) {
      setWarnOpen(true);
    } else {
      onSave({ customerName, description, items: rows, grandTotal });
    }
  };

  return (
    <Stack spacing={2}>
      <Card>
        <CardContent>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField
              label="Customer Name (optional)"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              fullWidth
              size="small"
            />
            <TextField
              label="Description / Note (optional)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              fullWidth
              size="small"
            />
          </Stack>
        </CardContent>
      </Card>

      <Card>
        <CardContent sx={{ p: { xs: 1.5, sm: 2 } }}>
          <Stack spacing={1.5} divider={<Divider />}>
            {rows.map((row, idx) => (
              <Stack key={row.id} spacing={1}>
                <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                  <Typography variant="caption" color="text.secondary" sx={{ minWidth: 22 }}>
                    #{idx + 1}
                  </Typography>
                  <Box
                    component="img"
                    src={row.itemDataUrl}
                    alt={`Item ${idx + 1}`}
                    sx={{ maxHeight: 48, maxWidth: '100%', objectFit: 'contain' }}
                  />
                </Stack>
                <Stack direction="row" spacing={1}>
                  <TextField
                    label="Qty"
                    type="number"
                    slotProps={{ htmlInput: { step: 'any', min: 0 } }}
                    value={row.qty}
                    onChange={(e) => handleQtyChange(row.id, e.target.value)}
                    sx={{ flex: 1 }}
                  />
                  <TextField
                    label="Price"
                    type="number"
                    slotProps={{ htmlInput: { step: 'any', min: 0 } }}
                    value={row.price}
                    onChange={(e) => handlePriceChange(row.id, e.target.value)}
                    sx={{ flex: 1 }}
                  />
                  <TextField
                    label="Total"
                    type="number"
                    slotProps={{ htmlInput: { step: 'any', min: 0 } }}
                    value={row.total}
                    onChange={(e) => handleTotalChange(row.id, e.target.value)}
                    sx={{ flex: 1 }}
                  />
                </Stack>
              </Stack>
            ))}
          </Stack>

          <Divider sx={{ my: 2 }} />
          <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="h6">Grand Total</Typography>
            <Typography variant="h5" color="primary" sx={{ fontWeight: 700 }}>
              {grandTotal.toFixed(2)}
            </Typography>
          </Stack>
        </CardContent>
      </Card>

      <Stack direction="row" spacing={2}>
        <Button variant="outlined" startIcon={<ArrowBackIcon />} onClick={onBack} disabled={saving}>
          {backLabel}
        </Button>
        <Button
          variant="contained"
          size="large"
          startIcon={<SaveIcon />}
          onClick={handleSaveClick}
          disabled={saving}
          sx={{ flexGrow: 1 }}
        >
          {saving ? 'Saving...' : 'Save Bill'}
        </Button>
      </Stack>

      <ConfirmDialog
        open={warnOpen}
        title="Empty or Zero Rows"
        message="One or more rows have an empty or zero Total. Do you still want to save this bill?"
        confirmLabel="Save Anyway"
        onConfirm={() => {
          setWarnOpen(false);
          onSave({ customerName, description, items: rows, grandTotal });
        }}
        onCancel={() => setWarnOpen(false)}
      />
    </Stack>
  );
};
