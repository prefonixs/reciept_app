import React, { useEffect, useRef, useState } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography,
} from '@mui/material';
import { perspectiveCrop, type Point } from '../../utils/imageProcessor';

interface PhotoCropDialogProps {
  open: boolean;
  canvas: HTMLCanvasElement | null;
  previewUrl: string | null;
  onClose: () => void;
  onApply: (croppedCanvas: HTMLCanvasElement) => void;
}

const DEFAULT_CORNERS: [Point, Point, Point, Point] = [
  { x: 0.08, y: 0.08 }, // TL
  { x: 0.92, y: 0.08 }, // TR
  { x: 0.92, y: 0.92 }, // BR
  { x: 0.08, y: 0.92 }, // BL
];

export const PhotoCropDialog: React.FC<PhotoCropDialogProps> = ({
  open,
  canvas,
  previewUrl,
  onClose,
  onApply,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [corners, setCorners] = useState<[Point, Point, Point, Point]>(DEFAULT_CORNERS);
  const [draggingIdx, setDraggingIdx] = useState<number | null>(null);

  useEffect(() => {
    if (open) {
      setCorners(DEFAULT_CORNERS);
      setDraggingIdx(null);
    }
  }, [open]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (draggingIdx === null || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    setCorners((prev) => {
      const next = [...prev] as [Point, Point, Point, Point];
      next[draggingIdx] = { x, y };
      return next;
    });
  };

  const handleApply = () => {
    if (!canvas) return;
    const cropped = perspectiveCrop(canvas, corners);
    onApply(cropped);
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>Crop & Flatten Photo</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
          Drag the 4 corners to line up with the paper edges.
        </Typography>
        {previewUrl && (
          <Box
            ref={containerRef}
            onPointerMove={handlePointerMove}
            onPointerUp={() => setDraggingIdx(null)}
            onPointerLeave={() => setDraggingIdx(null)}
            sx={{
              position: 'relative',
              width: '100%',
              userSelect: 'none',
              touchAction: 'none',
              bgcolor: 'grey.900',
            }}
          >
            <Box
              component="img"
              src={previewUrl}
              alt="Crop preview"
              sx={{ width: '100%', display: 'block', pointerEvents: 'none' }}
            />
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                pointerEvents: 'none',
              }}
            >
              <polygon
                points={corners.map((c) => `${c.x * 100},${c.y * 100}`).join(' ')}
                fill="rgba(25, 118, 210, 0.18)"
                stroke="#1976d2"
                strokeWidth="0.8"
              />
            </svg>
            {corners.map((c, idx) => (
              <Box
                key={idx}
                onPointerDown={() => setDraggingIdx(idx)}
                sx={{
                  position: 'absolute',
                  left: `${c.x * 100}%`,
                  top: `${c.y * 100}%`,
                  width: 28,
                  height: 28,
                  ml: '-14px',
                  mt: '-14px',
                  borderRadius: '50%',
                  bgcolor: 'primary.main',
                  border: '3px solid #fff',
                  boxShadow: 2,
                  cursor: 'grab',
                  zIndex: 4,
                }}
              />
            ))}
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={handleApply}>
          Apply Crop
        </Button>
      </DialogActions>
    </Dialog>
  );
};
