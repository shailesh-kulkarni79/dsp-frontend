import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { X } from 'lucide-react';

/**
 * Simple touch/pointer signature pad. Emits a data-URL PNG on change.
 *
 * Design notes:
 *  - Uses <canvas> with the device-pixel ratio for crisp lines on mobile.
 *  - Pointer events handle touch + mouse + pen with one code path.
 *  - Empty-by-default; parent decides whether the signature is "non-empty"
 *    by checking the data URL emitted (we expose `onChange(dataUrl|null)`).
 */
export function SignaturePad({
  value,
  onChange,
  width = 320,
  height = 140,
}: {
  value: string | null;
  onChange: (dataUrl: string | null) => void;
  width?: number;
  height?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [hasInk, setHasInk] = useState(Boolean(value));

  // Initialise canvas with DPR scaling
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    const ctx = canvas.getContext('2d')!;
    ctx.scale(dpr, dpr);
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#0f172a';
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);

    if (value) {
      const img = new Image();
      img.onload = () => ctx.drawImage(img, 0, 0, width, height);
      img.src = value;
      setHasInk(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width, height]);

  function start(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current!;
    canvas.setPointerCapture(e.pointerId);
    const ctx = canvas.getContext('2d')!;
    const rect = canvas.getBoundingClientRect();
    ctx.beginPath();
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
    setDrawing(true);
  }

  function move(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing) return;
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    const rect = canvas.getBoundingClientRect();
    ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
    ctx.stroke();
  }

  function end() {
    if (!drawing) return;
    setDrawing(false);
    const canvas = canvasRef.current!;
    const dataUrl = canvas.toDataURL('image/png');
    setHasInk(true);
    onChange(dataUrl);
  }

  function clear() {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    setHasInk(false);
    onChange(null);
  }

  return (
    <div className="space-y-2">
      <div className="rounded-md border border-slate-300 bg-white p-1">
        <canvas
          ref={canvasRef}
          style={{ width, height, touchAction: 'none' }}
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={end}
          onPointerLeave={end}
          aria-label="Signature pad — sign with your finger or stylus"
        />
      </div>
      <div className="flex items-center justify-between text-xs text-slate-500">
        <span>{hasInk ? 'Signature captured.' : 'Sign above with your finger.'}</span>
        <Button type="button" variant="ghost" size="sm" onClick={clear} disabled={!hasInk}>
          <X size={14} />
          Clear
        </Button>
      </div>
    </div>
  );
}
