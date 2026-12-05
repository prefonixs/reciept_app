import React, { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  CardContent,
  IconButton,
  MenuItem,
  Select,
  Stack,
  Typography,
} from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import DeleteIcon from '@mui/icons-material/Delete';
import AddIcon from '@mui/icons-material/Add';
import { useNavigate } from 'react-router-dom';
import apiClient from '../api/client';
import { AppLayout } from '../components/common/AppLayout';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { useAuth } from '../context/AuthContext';

interface BillSummary {
  id: string;
  version: number;
  customerName?: string;
  description?: string;
  grandTotal: number;
  createdAt: string;
}

type PdfSize = 'A4' | 'LETTER' | 'THERMAL_80MM' | 'THERMAL_58MM';

export const PastBillsPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [bills, setBills] = useState<BillSummary[]>([]);
  const [pdfSize, setPdfSize] = useState<PdfSize>('A4');
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadBills = async () => {
    try {
      const { data } = await apiClient.get('/bills');
      setBills(data);
    } catch {
      setError('Failed to load past bills.');
    }
  };

  useEffect(() => {
    loadBills();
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
      loadBills();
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

          <Button variant="contained" startIcon={<AddIcon />} onClick={() => navigate('/new-bill')}>
            New Bill
          </Button>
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
