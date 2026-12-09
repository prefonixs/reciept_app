import React, { useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  IconButton,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import CameraAltIcon from '@mui/icons-material/CameraAlt';
import PhotoLibraryIcon from '@mui/icons-material/PhotoLibrary';
import RotateLeftIcon from '@mui/icons-material/RotateLeft';
import RotateRightIcon from '@mui/icons-material/RotateRight';
import CropIcon from '@mui/icons-material/Crop';
import AutoFixHighIcon from '@mui/icons-material/AutoFixHigh';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import { useNavigate } from 'react-router-dom';
import apiClient from '../api/client';
import { AppLayout } from '../components/common/AppLayout';
import { BillingTable, type BillRowItem } from '../components/bill/BillingTable';
import { PhotoCropDialog } from '../components/bill/PhotoCropDialog';
import {
  cropRows,
  detectHorizontalRows,
  loadAndCompressImage,
  rotateCanvas,
  stackCanvasesVertically,
} from '../utils/imageProcessor';
import { recognizeQuantities } from '../utils/qtyOcr';

interface PhotoEntry {
  id: string;
  canvas: HTMLCanvasElement;
  previewUrl: string;
}

export const NewBillPage: React.FC = () => {
  const navigate = useNavigate();
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const imageBoxRef = useRef<HTMLDivElement>(null);

  const [photos, setPhotos] = useState<PhotoEntry[]>([]);
  const [stackedCanvas, setStackedCanvas] = useState<HTMLCanvasElement | null>(null);
  const [stackedPreviewUrl, setStackedPreviewUrl] = useState<string | null>(null);
  const [hSplits, setHSplits] = useState<number[]>([0, 1]);
  const [vSplit, setVSplit] = useState<number>(0.75);
  const [draggingHIndex, setDraggingHIndex] = useState<number | null>(null);
  const [draggingV, setDraggingV] = useState(false);
  const [billRows, setBillRows] = useState<BillRowItem[] | null>(null);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [croppingPhotoId, setCroppingPhotoId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFilesAdded = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setError(null);
    try {
      const added: PhotoEntry[] = [];
      for (const file of Array.from(files)) {
        const compressed = await loadAndCompressImage(file, 1600);
        added.push({
          id: `photo-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          canvas: compressed,
          previewUrl: compressed.toDataURL('image/jpeg', 0.9),
        });
      }
      setPhotos((prev) => [...prev, ...added]);
    } catch {
      setError('Could not load one or more images. Please try again.');
    } finally {
      e.target.value = '';
    }
  };

  const handleRotatePhoto = (id: string, clockwise: boolean) => {
    setPhotos((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        const rotated = rotateCanvas(p.canvas, clockwise);
        return { ...p, canvas: rotated, previewUrl: rotated.toDataURL('image/jpeg', 0.9) };
      })
    );
  };

  const handleMovePhoto = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= photos.length) return;
    setPhotos((prev) => {
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const handleDeletePhoto = (id: string) => {
    setPhotos((prev) => prev.filter((p) => p.id !== id));
  };

  const handleProceedToCutLines = () => {
    if (photos.length === 0) return;
    const combined = stackCanvasesVertically(photos.map((p) => p.canvas));
    setStackedCanvas(combined);
    setStackedPreviewUrl(combined.toDataURL('image/jpeg', 0.9));
    setHSplits(detectHorizontalRows(combined));
    setBillRows(null);
  };

  const handleAutoDetect = () => {
    if (!stackedCanvas) return;
    setHSplits(detectHorizontalRows(stackedCanvas));
  };

  const handleAddSplit = () => {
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
    if (!stackedCanvas) return;
    setError(null);
    setOcrLoading(true);
    try {
      const rows = cropRows(stackedCanvas, hSplits, vSplit);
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
      const rows = cropRows(stackedCanvas, hSplits, vSplit);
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
          onChange={handleFilesAdded}
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={handleFilesAdded}
        />

        {!stackedPreviewUrl ? (
          <>
            <Card>
              <CardContent sx={{ textAlign: 'center', py: photos.length === 0 ? 5 : 2 }}>
                <Typography variant="h6" gutterBottom>
                  {photos.length === 0 ? 'Take or Upload Grocery List Photos' : `Photos (${photos.length})`}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                  Add one or more photos, rotate or reorder them, then stack for cut lines.
                </Typography>
                <Stack direction="row" spacing={2} sx={{ justifyContent: 'center' }}>
                  <Tooltip title="Take Photo">
                    <IconButton
                      color="primary"
                      size="large"
                      onClick={() => cameraInputRef.current?.click()}
                      sx={{ border: '1px solid', borderColor: 'primary.main' }}
                      aria-label="Take Photo"
                    >
                      <CameraAltIcon />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="Upload from Gallery (Multiple)">
                    <IconButton
                      color="primary"
                      size="large"
                      onClick={() => galleryInputRef.current?.click()}
                      sx={{ border: '1px solid', borderColor: 'primary.main' }}
                      aria-label="Upload from Gallery"
                    >
                      <PhotoLibraryIcon />
                    </IconButton>
                  </Tooltip>
                </Stack>
              </CardContent>
            </Card>

            {photos.map((photo, idx) => (
              <Card key={photo.id}>
                <CardContent sx={{ p: 1.5 }}>
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="subtitle2">Page #{idx + 1}</Typography>
                    <Stack direction="row" spacing={0.5}>
                      <Tooltip title="Move Up">
                        <span>
                          <IconButton size="small" disabled={idx === 0} onClick={() => handleMovePhoto(idx, -1)}>
                            <ArrowUpwardIcon fontSize="small" />
                          </IconButton>
                        </span>
                      </Tooltip>
                      <Tooltip title="Move Down">
                        <span>
                          <IconButton
                            size="small"
                            disabled={idx === photos.length - 1}
                            onClick={() => handleMovePhoto(idx, 1)}
                          >
                            <ArrowDownwardIcon fontSize="small" />
                          </IconButton>
                        </span>
                      </Tooltip>
                      <Tooltip title="Rotate 90° Left">
                        <IconButton size="small" onClick={() => handleRotatePhoto(photo.id, false)}>
                          <RotateLeftIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Rotate 90° Right">
                        <IconButton size="small" onClick={() => handleRotatePhoto(photo.id, true)}>
                          <RotateRightIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Crop & Flatten (4-Corner)">
                        <IconButton size="small" color="primary" onClick={() => setCroppingPhotoId(photo.id)}>
                          <CropIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Remove Photo">
                        <IconButton size="small" color="error" onClick={() => handleDeletePhoto(photo.id)}>
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </Stack>
                  </Stack>
                  <Box
                    component="img"
                    src={photo.previewUrl}
                    alt={`Page ${idx + 1}`}
                    sx={{ width: '100%', maxHeight: 320, objectFit: 'contain', bgcolor: 'grey.100', borderRadius: 1 }}
                  />
                </CardContent>
              </Card>
            ))}

            {photos.length > 0 && (
              <Button
                variant="contained"
                size="large"
                endIcon={<ArrowForwardIcon />}
                onClick={handleProceedToCutLines}
              >
                Stack {photos.length} {photos.length === 1 ? 'Photo' : 'Photos'} & Add Cut Lines
              </Button>
            )}
          </>
        ) : billRows ? (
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
                  originalImageBase64: stackedPreviewUrl,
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
          <>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <Tooltip title="Back to Photos">
                <IconButton
                  onClick={() => {
                    setStackedCanvas(null);
                    setStackedPreviewUrl(null);
                  }}
                  sx={{ border: '1px solid', borderColor: 'divider' }}
                  aria-label="Back to Photos"
                >
                  <ArrowBackIcon />
                </IconButton>
              </Tooltip>
              <Tooltip title="Auto-Detect Rows">
                <IconButton
                  color="primary"
                  onClick={handleAutoDetect}
                  sx={{ border: '1px solid', borderColor: 'divider' }}
                  aria-label="Auto-Detect Rows"
                >
                  <AutoFixHighIcon />
                </IconButton>
              </Tooltip>
              <Tooltip title="Add Row Split">
                <IconButton
                  color="primary"
                  onClick={handleAddSplit}
                  sx={{ border: '1px solid', borderColor: 'divider' }}
                  aria-label="Add Row Split"
                >
                  <AddIcon />
                </IconButton>
              </Tooltip>
              <Typography variant="body2" color="text.secondary" sx={{ ml: 1 }}>
                {hSplits.length - 1} rows
              </Typography>
            </Stack>

            <Typography variant="body2" color="text.secondary">
              Drag the <strong>blue vertical bar</strong> to separate Item (left) from Qty (right). Drag{' '}
              <strong>red horizontal bars</strong> to adjust rows.
            </Typography>

            <Box sx={{ px: { xs: 3.5, sm: 4 } }}>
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
                  border: '1px solid',
                  borderColor: 'divider',
                }}
              >
              <Box
                component="img"
                src={stackedPreviewUrl}
                alt="Stacked grocery list"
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
                  touchAction: 'none',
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
                      touchAction: 'none',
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
            </Box>

            <Button
              variant="contained"
              size="large"
              endIcon={ocrLoading ? <CircularProgress size={20} color="inherit" /> : <ArrowForwardIcon />}
              onClick={handleCropAndContinue}
              disabled={ocrLoading}
            >
              {ocrLoading ? 'Reading Quantities (OCR)...' : `Crop ${hSplits.length - 1} Rows & Continue`}
            </Button>
          </>
        )}
      </Stack>

      <PhotoCropDialog
        open={!!croppingPhotoId}
        canvas={photos.find((p) => p.id === croppingPhotoId)?.canvas || null}
        previewUrl={photos.find((p) => p.id === croppingPhotoId)?.previewUrl || null}
        onClose={() => setCroppingPhotoId(null)}
        onApply={(croppedCanvas) => {
          setPhotos((prev) =>
            prev.map((p) =>
              p.id === croppingPhotoId
                ? { ...p, canvas: croppedCanvas, previewUrl: croppedCanvas.toDataURL('image/jpeg', 0.9) }
                : p
            )
          );
          setCroppingPhotoId(null);
        }}
      />
    </AppLayout>
  );
};
