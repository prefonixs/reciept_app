import React, { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  MenuItem,
  Select,
  Stack,
  Typography,
} from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import DeleteIcon from '@mui/icons-material/Delete';
import AddIcon from '@mui/icons-material/Add';
import VisibilityIcon from '@mui/icons-material/Visibility';
import EditIcon from '@mui/icons-material/Edit';
import RefreshIcon from '@mui/icons-material/Refresh';
import { useNavigate } from 'react-router-dom';
import apiClient from '../api/client';
import { AppLayout } from '../components/common/AppLayout';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { useAuth } from '../context/AuthContext';

interface BillItemSummary {
  id: string;
  itemImageUrl: string;
  qty: number;
  price?: number | null;
  total: number;
}

interface BillSummary {
  id: string;
  version: number;
  customerName?: string;
  description?: string;
  grandTotal: number;
  createdAt: string;
  items?: BillItemSummary[];
}

const BILLS_CACHE_KEY = 'cached_bills_list';

type PdfSize = 'A4' | 'LETTER' | 'THERMAL_80MM' | 'THERMAL_58MM';

export const PastBillsPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [bills, setBills] = useState<BillSummary[]>(() => {
    const cached = sessionStorage.getItem(BILLS_CACHE_KEY);
    return cached ? JSON.parse(cached) : [];
  });
  const [pdfSize, setPdfSize] = useState<PdfSize>('A4');
  const [viewBill, setViewBill] = useState<BillSummary | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadBills = async (force = false) => {
    if (!force && sessionStorage.getItem(BILLS_CACHE_KEY)) {
      return;
    }
    try {
      const { data } = await apiClient.get('/bills');
      setBills(data);
      sessionStorage.setItem(BILLS_CACHE_KEY, JSON.stringify(data));
    } catch {
      setError('Failed to load past bills.');
    }
  };

  useEffect(() => {
    loadBills(false);
  }, []);

  const handleDownloadPdf = async (id: string) => {
    try {
      const response = await apiClient.get(`/bills/${id}/pdf?size=${pdfSize}`, {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `bill-${id}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      setError('Failed to download PDF.');
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await apiClient.delete(`/bills/${deleteId}`);
      setDeleteId(null);
      loadBills(true);
    } catch {
      setError('Failed to delete bill.');
    }
  };

  return (
    <AppLayout title={`${user?.shopName || 'Shop'}-bills`}>
      <Stack spacing={2}>
        {error && <Alert severity="error">{error}</Alert>}

        <Stack direction="row" spacing={2} sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <Select
            size="small"
            value={pdfSize}
            onChange={(e) => setPdfSize(e.target.value as PdfSize)}
          >
            <MenuItem value="A4">PDF: A4</MenuItem>
            <MenuItem value="LETTER">PDF: Letter</MenuItem>
            <MenuItem value="THERMAL_80MM">PDF: 80mm Thermal</MenuItem>
            <MenuItem value="THERMAL_58MM">PDF: 58mm Thermal</MenuItem>
          </Select>

          <Stack direction="row" spacing={1}>
            <IconButton onClick={() => loadBills(true)} aria-label="Refresh bills">
              <RefreshIcon />
            </IconButton>
            <Button variant="contained" startIcon={<AddIcon />} onClick={() => navigate('/new-bill')}>
              New Bill
            </Button>
          </Stack>
        </Stack>

        {bills.length === 0 ? (
          <Card>
            <CardContent>
              <Typography color="text.secondary" align="center">
                No bills saved yet.
              </Typography>
            </CardContent>
          </Card>
        ) : (
          bills.map((bill) => (
            <Card key={bill.id}>
              <CardContent>
                <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                      {bill.customerName || 'Walk-in Customer'} (v{bill.version})
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {new Date(bill.createdAt).toLocaleString()}
                      {bill.description ? ` • ${bill.description}` : ''}
                    </Typography>
                    <Typography variant="h6" color="primary" sx={{ mt: 0.5 }}>
                      {Number(bill.grandTotal).toFixed(2)}
                    </Typography>
                  </div>
                  <Stack direction="row" spacing={1}>
                    <IconButton color="primary" onClick={() => setViewBill(bill)} aria-label="View bill">
                      <VisibilityIcon />
                    </IconButton>
                    <IconButton color="primary" onClick={() => navigate(`/bills/${bill.id}/edit`)} aria-label="Edit bill">
                      <EditIcon />
                    </IconButton>
                    <IconButton color="primary" onClick={() => handleDownloadPdf(bill.id)} aria-label="Download PDF">
                      <DownloadIcon />
                    </IconButton>
                    <IconButton color="error" onClick={() => setDeleteId(bill.id)} aria-label="Delete bill">
                      <DeleteIcon />
                    </IconButton>
                  </Stack>
                </Stack>
              </CardContent>
            </Card>
          ))
        )}
      </Stack>

      <Dialog open={!!viewBill} onClose={() => setViewBill(null)} fullWidth maxWidth="sm">
        <DialogTitle>
          {viewBill?.customerName || 'Walk-in Customer'} (v{viewBill?.version})
        </DialogTitle>
        <DialogContent dividers>
          {viewBill && (
            <Stack spacing={1.5}>
              <Typography variant="body2" color="text.secondary">
                {new Date(viewBill.createdAt).toLocaleString()}
                {viewBill.description ? ` • ${viewBill.description}` : ''}
              </Typography>
              <Divider />
              {(viewBill.items || []).map((item, idx) => (
                <Stack
                  key={item.id || idx}
                  direction="row"
                  spacing={1.5}
                  sx={{ alignItems: 'center', justifyContent: 'space-between' }}
                >
                  <Box
                    component="img"
                    src={item.itemImageUrl}
                    alt={`Item ${idx + 1}`}
                    sx={{ maxHeight: 40, maxWidth: '45%', objectFit: 'contain' }}
                  />
                  <Typography variant="body2">
                    {item.qty} × {item.price != null ? item.price : '-'} ={' '}
                    <strong>{Number(item.total).toFixed(2)}</strong>
                  </Typography>
                </Stack>
              ))}
              <Divider />
              <Typography variant="h6" align="right" color="primary">
                Grand Total: {Number(viewBill.grandTotal).toFixed(2)}
              </Typography>
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setViewBill(null)}>Close</Button>
          {viewBill && (
            <Button variant="contained" startIcon={<DownloadIcon />} onClick={() => handleDownloadPdf(viewBill.id)}>
              Download PDF
            </Button>
          )}
        </DialogActions>
      </Dialog>

      <ConfirmDialog
        open={!!deleteId}
        title="Delete Bill?"
        message="This bill will be moved to trash (soft-deleted)."
        confirmLabel="Delete"
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
      />
    </AppLayout>
  );
};
