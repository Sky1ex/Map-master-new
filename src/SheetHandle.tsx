import { useRef } from 'react';

export function SheetHandle({ full, onChange, controls }: {
  full: boolean;
  onChange: (full: boolean) => void;
  controls: string;
}) {
  const start = useRef<{ id: number; x: number; y: number } | null>(null);
  const suppressClick = useRef(false);
  return (
    <button
      type="button"
      className="sheet-handle"
      aria-label={full ? 'Свернуть панель' : 'Развернуть панель на весь экран'}
      aria-expanded={full}
      aria-controls={controls}
      onPointerDown={(event) => {
        if (event.button !== 0 || start.current) return;
        suppressClick.current = false;
        start.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
        event.currentTarget.setPointerCapture?.(event.pointerId);
      }}
      onPointerUp={(event) => {
        const origin = start.current;
        if (!origin || origin.id !== event.pointerId) return;
        start.current = null;
        const dy = event.clientY - origin.y;
        if (Math.hypot(event.clientX - origin.x, dy) < 12) return;
        suppressClick.current = true;
        if (Math.abs(dy) >= 45 && Math.abs(dy) > Math.abs(event.clientX - origin.x)) onChange(dy < 0);
      }}
      onLostPointerCapture={() => { start.current = null; }}
      onPointerCancel={() => { start.current = null; }}
      onClick={(event) => {
        if (!suppressClick.current || event.detail === 0) onChange(!full);
        suppressClick.current = false;
      }}
    ><span aria-hidden="true" /></button>
  );
}
