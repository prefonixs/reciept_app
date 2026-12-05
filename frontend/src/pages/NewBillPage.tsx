import React, { useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  IconButton,
  Stack,
  Typography,
} from '@mui/material';
import CameraAltIcon from '@mui/icons-material/CameraAlt';
import RotateLeftIcon from '@mui/icons-material/RotateLeft';
import RotateRightIcon from '@mui/icons-material/RotateRight';
import AutoFixHighIcon from '@mui/icons-material/AutoFixHigh';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import { AppLayout } from '../components/common/AppLayout';
import {
  cropRows,
  detectHorizontalRows,
  loadAndCompressImage,
  rotateCanvas,
} from '../utils/imageProcessor';
import { recognizeQuantities } from '../utils/qtyOcr';
import { BillingTable, type BillRowItem } from '../components/bill/BillingTable';
import { CircularProgress } from '@mui/material';
import apiClient from '../api/client';
import { useNavigate } from 'react-router-dom';

export const NewBillPage: React.FC = () => {
  const navigate = useNavigate();
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const imageBoxRef = useRef<HTMLDivElement>(null);

  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [hSplits, setHSplits] = useState<number[]>([0, 1]);
  const [vSplit, setVSplit] = useState<number>(0.75);
  const [draggingHIndex, setDraggingHIndex] = useState<number | null>(null);
  const [draggingV, setDraggingV] = useState(false);
  const [billRows, setBillRows] = useState<BillRowItem[] | null>(null);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const updateCanvas = (newCanvas: HTMLCanvasElement, autoDetect = true) => {
    setCanvas(newCanvas);
    setPreviewUrl(newCanvas.toDataURL('image/jpeg', 0.9));
    setBillRows(null);
    if (autoDetect) {
      setHSplits(detectHorizontalRows(newCanvas));
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const compressed = await loadAndCompressImage(file, 1600);
      updateCanvas(compressed, true);
    } catch {
      setError('Could not load image. Please try another photo.');
    }
  };

  const handleRotate = (clockwise: boolean) => {
    if (!canvas) return;
    const rotated = rotateCanvas(canvas, clockwise);
    updateCanvas(rotated, true);
  };

  const handleAutoDetect = () => {
    if (!canvas) return;
    setHSplits(detectHorizontalRows(canvas));
  };

  const handleAddSplit = () => {
    // Add a split in the middle of the largest gap
    let maxGap = 0;
    let insertVal = 0.5;
    for (let i = 0; i < hSplits.length - 1; i++) {
      const gap = hSplits[i + 1] - hSplits[i];
      if (gap > maxGap) {
        maxGap = gap;
        insertVal = (hSplits[i] + hSplits[i + 1]) / 2;
      }
    }
    setHSplits([...hSplits, Number(insertVal.toFixed(4))].sort((a, b) => a - b));
  };

  const handleDeleteSplit = (index: number) => {
    if (index <= 0 || index >= hSplits.length - 1) return;
    setHSplits(hSplits.filter((_, i) => i !== index));
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!imageBoxRef.current) return;
    const rect = imageBoxRef.current.getBoundingClientRect();

    if (draggingV) {
      const x = Math.min(0.95, Math.max(0.2, (e.clientX - rect.left) / rect.width));
      setVSplit(Number(x.toFixed(4)));
    } else if (draggingHIndex !== null) {
      const min = hSplits[draggingHIndex - 1] + 0.02;
      const max = hSplits[draggingHIndex + 1] - 0.02;
      const y = Math.min(max, Math.max(min, (e.clientY - rect.top) / rect.height));
      const next = [...hSplits];
      next[draggingHIndex] = Number(y.toFixed(4));
      setHSplits(next);
    }
  };

  const handlePointerUp = () => {
    setDraggingV(false);
    setDraggingHIndex(null);
  };

  const handleCropAndContinue = async () => {
    if (!canvas) return;
    setError(null);
    setOcrLoading(true);
    try {
      const rows = cropRows(canvas, hSplits, vSplit);
      const qtys = await recognizeQuantities(rows.map((r) => r.qtyDataUrl));
      setBillRows(
        rows.map((r, idx) => ({
          id: r.id,
          itemDataUrl: r.itemDataUrl,
          qty: qtys[idx] || '1',
          price: '',
          total: '',
        }))
      );
    } catch {
      setError('OCR failed on quantities, but you can still enter them manually.');
      const rows = cropRows(canvas, hSplits, vSplit);
      setBillRows(
        rows.map((r) => ({
          id: r.id,
          itemDataUrl: r.itemDataUrl,
          qty: '1',
          price: '',
          total: '',
        }))
      );
    } finally {
      setOcrLoading(false);
    }
  };

  return (
    <AppLayout title="New Bill">
      <Stack spacing={2}>
        {error && <Alert severity="error">{error}</Alert>}

        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          hidden
          onChange={handleFileChange}
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          hidden
          onChange={handleFileChange}
        />

        {!previewUrl ? (
          <Card>
            <CardContent sx={{ textAlign: 'center', py: 6 }}>
              <Typography variant="h6" gutterBottom>
                Take or Upload Grocery List Photo
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                Make sure the list is well-lit and roughly vertical.
              </Typography>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ justifyContent: 'center' }}>
                <Button
                  variant="contained"
                  size="large"
                  startIcon={<CameraAltIcon />}
                  onClick={() => cameraInputRef.current?.click()}
                >
                  Take Photo
                </Button>
                <Button
                  variant="outlined"
                  size="large"
                  onClick={() => galleryInputRef.current?.click()}
                >
                  Upload from Gallery
                </Button>
              </Stack>
            </CardContent>
          </Card>
        ) : (
          <>
            <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
              <Button
                variant="outlined"
                startIcon={<CameraAltIcon />}
                onClick={() => cameraInputRef.current?.click()}
              >
                Retake
              </Button>
              <Button
                variant="outlined"
                onClick={() => galleryInputRef.current?.click()}
              >
                Gallery
              </Button>
              <Button variant="outlined" startIcon={<RotateLeftIcon />} onClick={() => handleRotate(false)}>
                90° Left
              </Button>
              <Button variant="outlined" startIcon={<RotateRightIcon />} onClick={() => handleRotate(true)}>
                90° Right
              </Button>
              <Button variant="outlined" startIcon={<AutoFixHighIcon />} onClick={handleAutoDetect}>
                Auto-Detect Rows
              </Button>
              <Button variant="outlined" startIcon={<AddIcon />} onClick={handleAddSplit}>
                Add Row Split
              </Button>
            </Stack>

            <Typography variant="body2" color="text.secondary">
              Drag the <strong>blue vertical line</strong> to separate Item (left) from Qty (right). Drag{' '}
              <strong>red horizontal lines</strong> to adjust rows ({hSplits.length - 1} rows).
            </Typography>

            <Box
              ref={imageBoxRef}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
              sx={{
                position: 'relative',
                width: '100%',
                maxWidth: 600,
                mx: 'auto',
                userSelect: 'none',
                touchAction: 'none',
                border: '1px solid',
                borderColor: 'divider',
              }}
            >
              <Box
                component="img"
                src={previewUrl}
                alt="Grocery list"
                sx={{ width: '100%', display: 'block', pointerEvents: 'none' }}
              />

              {/* Vertical Qty Divider */}
              <Box
                onPointerDown={() => setDraggingV(true)}
                sx={{
                  position: 'absolute',
                  top: 0,
                  bottom: 0,
                  left: `${vSplit * 100}%`,
                  width: 28,
                  ml: '-14px',
                  bgcolor: 'rgba(25, 118, 210, 0.16)',
                  borderLeft: '2px solid',
                  borderRight: '2px solid',
                  borderColor: 'rgba(25, 118, 210, 0.45)',
                  cursor: 'ew-resize',
                  zIndex: 3,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Box sx={{ width: 2, height: '100%', bgcolor: 'primary.main' }} />
                <Chip
                  label="QTY"
                  size="small"
                  color="primary"
                  sx={{ position: 'absolute', top: 6, pointerEvents: 'none' }}
                />
              </Box>

              {/* Horizontal Row Splits */}
              {hSplits.slice(1, -1).map((y, idx) => {
                const splitIndex = idx + 1;
                return (
                  <Box
                    key={splitIndex}
                    onPointerDown={() => setDraggingHIndex(splitIndex)}
                    sx={{
                      position: 'absolute',
                      left: 0,
                      right: 0,
                      top: `${y * 100}%`,
                      height: 22,
                      mt: '-11px',
                      bgcolor: 'rgba(211, 47, 47, 0.15)',
                      cursor: 'ns-resize',
                      zIndex: 2,
                      display: 'flex',
                      alignItems: 'center',
                    }}
                  >
                    <Box sx={{ width: '100%', height: 2, bgcolor: 'error.main' }} />
                    <IconButton
                      size="small"
                      color="error"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteSplit(splitIndex);
                      }}
                      sx={{
                        position: 'absolute',
                        right: 4,
                        bgcolor: 'background.paper',
                        boxShadow: 1,
                      }}
                      aria-label="Delete row split"
                    >
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </Box>
                );
              })}
            </Box>

            {billRows ? (
              <BillingTable
                initialRows={billRows}
                onBack={() => setBillRows(null)}
                saving={saving}
                onSave={async (payload) => {
                  setSaving(true);
                  setError(null);
                  try {
                    await apiClient.post('/bills', {
                      customerName: payload.customerName || null,
                      description: payload.description || null,
                      originalImageBase64: previewUrl,
                      grandTotal: payload.grandTotal,
                      items: payload.items.map((item) => ({
                        itemImageBase64: item.itemDataUrl,
                        qty: parseFloat(item.qty) || 1,
                        price: item.price ? parseFloat(item.price) : null,
                        total: parseFloat(item.total) || 0,
                      })),
                    });
                    sessionStorage.removeItem('cached_bills_list');
                    navigate('/bills');
                  } catch {
                    setError('Failed to save bill. Please try again.');
                  } finally {
                    setSaving(false);
                  }
                }}
              />
            ) : (
              <Button
                variant="contained"
                size="large"
                endIcon={ocrLoading ? <CircularProgress size={20} color="inherit" /> : <ArrowForwardIcon />}
                onClick={handleCropAndContinue}
                disabled={ocrLoading}
              >
                {ocrLoading ? 'Reading Quantities (OCR)...' : `Crop ${hSplits.length - 1} Rows & Continue`}
              </Button>
            )}
          </>
        )}
      </Stack>
    </AppLayout>
  );
};
