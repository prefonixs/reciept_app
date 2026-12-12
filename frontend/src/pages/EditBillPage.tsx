import React, { useEffect, useState } from 'react';
import { Alert, CircularProgress, Stack } from '@mui/material';
import { useNavigate, useParams } from 'react-router-dom';
import apiClient from '../api/client';
import { AppLayout } from '../components/common/AppLayout';
import { BillingTable, type BillRowItem } from '../components/bill/BillingTable';

export const EditBillPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [initialRows, setInitialRows] = useState<BillRowItem[] | null>(null);
  const [customerName, setCustomerName] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadBill = async () => {
      try {
        const cachedRaw = sessionStorage.getItem('cached_bills_list');
        let bill: any = cachedRaw
          ? JSON.parse(cachedRaw).find((b: any) => b.id === id)
          : null;

        if (!bill) {
          const { data } = await apiClient.get(`/bills/${id}`);
          bill = data;
        }

        setCustomerName(bill.customerName || '');
        setDescription(bill.description || '');
        setInitialRows(
          (bill.items || []).map((item: any, idx: number) => ({
            id: item.id || `item-${idx}`,
            itemDataUrl: item.itemImageUrl,
            qty: String(item.qty ?? 1),
            price: item.price != null ? String(item.price) : '',
            total: String(item.total ?? 0),
          }))
        );
      } catch {
        setError('Failed to load bill for editing.');
      }
    };

    if (id) loadBill();
  }, [id]);

  return (
    <AppLayout title="Edit Bill">
      <Stack spacing={2}>
        {error && <Alert severity="error">{error}</Alert>}
        {!initialRows ? (
          <Stack sx={{ alignItems: 'center', py: 6 }}>
            <CircularProgress />
          </Stack>
        ) : (
          <BillingTable
            initialRows={initialRows}
            initialCustomerName={customerName}
            initialDescription={description}
            backLabel="Cancel"
            onBack={() => navigate('/bills')}
            saving={saving}
            onSave={async (payload) => {
              setSaving(true);
              setError(null);
              try {
                await apiClient.put(`/bills/${id}`, {
                  customerName: payload.customerName || null,
                  description: payload.description || null,
                  grandTotal: payload.grandTotal,
                  items: payload.items.map((item) => ({
                    itemImageUrl: item.itemDataUrl,
                    qty: parseFloat(item.qty) || 1,
                    price: item.price ? parseFloat(item.price) : null,
                    total: parseFloat(item.total) || 0,
                  })),
                });
                sessionStorage.removeItem('cached_bills_list');
                navigate('/bills');
              } catch {
                setError('Failed to update bill. Please try again.');
              } finally {
                setSaving(false);
              }
            }}
          />
        )}
      </Stack>
    </AppLayout>
  );
};
