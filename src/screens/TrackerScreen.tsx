import { useEffect, useMemo, useRef, useState } from 'react';
import { cellsArray, setBit, stitchedArray, schemeTotal } from '@/lib/store';
import type { Scheme } from '@/lib/store';
import { bytesToBase64 } from '@/lib/stitch';

interface Props {
  scheme: Scheme;
  onBack: () => void;
  onProgress: (schemeId: string, stitched: string) => void;
}

// Трекер: сетка крестиков на canvas. Тап = отметить/снять крестик.

export function TrackerScreen({ scheme, onBack, onProgress }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [stitched, setStitched] = useState<Uint8Array>(() => stitchedArray(scheme));
  const [zoom, setZoom] = useState(1);
  const [filter, setFilter] = useState<number | null>(null); // индекс цвета или null = все
  const drag = useRef<{ x: number; y: number; moved: boolean; sx: number; sy: number } | null>(
    null
  );
  const offset = useRef({ x: 0, y: 0 });

  const cells = useMemo(() => cellsArray(scheme), [scheme]);
  const total = schemeTotal(scheme);
  const inited = useRef(false);
  const cellCount = scheme.width * scheme.height;
  const done = useMemo(() => {
    let n = 0;
    for (let i = 0; i < cellCount; i++) if (stitched[i >> 3] & (1 << (i & 7))) n++;
    return n;
  }, [stitched, cellCount]);

  // стартовый зум: чтобы клетки были крупными и видны символы
  useEffect(() => {
    if (inited.current) return;
    const wrap = wrapRef.current;
    if (!wrap) return;
    inited.current = true;
    const base = wrap.clientWidth / scheme.width;
    setZoom(Math.max(1, Math.min(20, +(16 / Math.max(1, base)).toFixed(2))));
  }, [scheme.width]);

  // перерисовка
  useEffect(() => {
    const cv = canvasRef.current;
    const wrap = wrapRef.current;
    if (!cv || !wrap) return;
    const ctx = cv.getContext('2d')!;
    const dpr = window.devicePixelRatio || 1;
    const W = wrap.clientWidth;
    const H = wrap.clientHeight;
    cv.width = W * dpr;
    cv.height = H * dpr;
    cv.style.width = `${W}px`;
    cv.style.height = `${H}px`;
    ctx.scale(dpr, dpr);

    ctx.fillStyle = '#f8f4ee';
    ctx.fillRect(0, 0, W, H);

    const cell = Math.max(6, Math.min((W / scheme.width) * zoom, 40));
    const ox = offset.current.x;
    const oy = offset.current.y;

    const x0 = Math.max(0, Math.floor(-ox / cell) - 1);
    const y0 = Math.max(0, Math.floor(-oy / cell) - 1);
    const x1 = Math.min(scheme.width, Math.ceil((W - ox) / cell) + 1);
    const y1 = Math.min(scheme.height, Math.ceil((H - oy) / cell) + 1);

    ctx.font = `${Math.max(8, cell * 0.55)}px Manrope, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const i = y * scheme.width + x;
        const ci = cells[i];
        if (ci === 255) continue; // пустая клетка (дырка в схеме XSD)
        const px = ox + x * cell;
        const py = oy + y * cell;
        const isStitched = (stitched[i >> 3] >> (i & 7)) & 1;
        const dim = filter !== null && filter !== ci;

        if (isStitched) {
          ctx.fillStyle = scheme.colors[ci]?.hex ?? '#999';
          ctx.globalAlpha = dim ? 0.15 : 1;
          ctx.fillRect(px, py, cell - 1, cell - 1);
          // «крестик»
          ctx.strokeStyle = 'rgba(35,21,3,0.55)';
          ctx.lineWidth = Math.max(1, cell * 0.08);
          ctx.beginPath();
          const p = cell * 0.18;
          ctx.moveTo(px + p, py + p);
          ctx.lineTo(px + cell - p, py + cell - p);
          ctx.moveTo(px + cell - p, py + p);
          ctx.lineTo(px + p, py + cell - p);
          ctx.stroke();
        } else {
          ctx.fillStyle = '#fffefb';
          ctx.globalAlpha = dim ? 0.2 : 1;
          ctx.fillRect(px, py, cell - 1, cell - 1);
          ctx.strokeStyle = 'rgba(35,21,3,0.14)';
          ctx.lineWidth = 1;
          ctx.strokeRect(px + 0.5, py + 0.5, cell - 1, cell - 1);
          const sym = scheme.colors[ci]?.symbol;
          if (sym && cell >= 7 && !dim) {
            ctx.fillStyle = 'rgba(35,21,3,0.45)';
            ctx.fillText(sym, px + cell / 2, py + cell / 2);
          }
        }
        ctx.globalAlpha = 1;
      }
    }
  }, [stitched, zoom, filter, scheme, cells]);

  const toggleAt = (clientX: number, clientY: number) => {
    const cv = canvasRef.current;
    if (!cv) return;
    const rect = cv.getBoundingClientRect();
    const cell = Math.max(6, Math.min((rect.width / scheme.width) * zoom, 40));
    const x = Math.floor((clientX - rect.left - offset.current.x) / cell);
    const y = Math.floor((clientY - rect.top - offset.current.y) / cell);
    if (x < 0 || y < 0 || x >= scheme.width || y >= scheme.height) return;
    const i = y * scheme.width + x;
    if (cells[i] === 255) return; // пустые клетки не отмечаем
    const next = stitched.slice();
    setBit(next, i, !((next[i >> 3] >> (i & 7)) & 1));
    setStitched(next);
    onProgress(scheme.id, bytesToBase64(next));
  };

  return (
    <div className="fixed inset-0 z-40 bg-background flex flex-col">
      {/* Шапка */}
      <div className="px-4 pt-4 pb-3 max-w-md w-full mx-auto">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="w-10 h-10 shrink-0 rounded-full bg-muted flex items-center justify-center"
            aria-label="Назад"
          >
            ←
          </button>
          <div className="flex-1 min-w-0">
            <div className="font-display text-lg truncate">{scheme.name}</div>
            <div className="text-xs text-muted-foreground">
              {scheme.width}×{scheme.height} · {scheme.colors.length} цветов
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className="font-display">{Math.round((done / total) * 100)}%</div>
            <div className="text-xs text-muted-foreground">
              {done.toLocaleString('ru-RU')} / {total.toLocaleString('ru-RU')}
            </div>
          </div>
        </div>
        <div className="mt-3 h-2 bg-muted rounded-full overflow-hidden">
          <div
            className="h-full bg-primary rounded-full transition-all"
            style={{ width: `${(done / total) * 100}%` }}
          />
        </div>
      </div>

      {/* Фильтр цветов */}
      <div className="max-w-md w-full mx-auto px-4 pb-2">
        <div className="flex gap-2 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setFilter(null)}
            className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-bold border ${
              filter === null
                ? 'bg-foreground text-background'
                : 'bg-card text-muted-foreground'
            }`}
          >
            Все
          </button>
          {scheme.colors.map((c, i) => (
            <button
              key={c.hex}
              onClick={() => setFilter(filter === i ? null : i)}
              className={`shrink-0 w-8 h-8 rounded-full border-2 ${
                filter === i ? 'border-foreground' : 'border-transparent'
              }`}
              style={{ backgroundColor: c.hex }}
              title={`${c.symbol} · ${c.hex} · ${c.count} шт.`}
              aria-label={`Цвет ${c.hex}`}
            />
          ))}
        </div>
      </div>

      {/* Холст */}
      <div
        ref={wrapRef}
        className="flex-1 relative overflow-hidden touch-none"
        onPointerDown={(e) => {
          drag.current = { x: e.clientX, y: e.clientY, moved: false, sx: offset.current.x, sy: offset.current.y };
          (e.target as HTMLElement).setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          const dx = e.clientX - drag.current.x;
          const dy = e.clientY - drag.current.y;
          if (Math.abs(dx) + Math.abs(dy) > 6) drag.current.moved = true;
          if (drag.current.moved) {
            offset.current = { x: drag.current.sx + dx, y: drag.current.sy + dy };
            // принудительный ре-рендер для перерисовки
            setStitched((s) => s.slice());
          }
        }}
        onPointerUp={(e) => {
          if (drag.current && !drag.current.moved) toggleAt(e.clientX, e.clientY);
          drag.current = null;
        }}
      >
        <canvas ref={canvasRef} className="absolute inset-0" />
      </div>

      {/* Зум */}
      <div className="max-w-md w-full mx-auto px-4 py-3 flex items-center justify-between">
        <div className="flex gap-2">
          <button
            onClick={() => setZoom((z) => Math.max(0.5, +(z / 1.3).toFixed(2)))}
            className="w-11 h-11 rounded-full bg-card border font-bold text-lg"
            aria-label="Отдалить"
          >
            −
          </button>
          <button
            onClick={() => setZoom((z) => Math.min(20, +(z * 1.3).toFixed(2)))}
            className="w-11 h-11 rounded-full bg-card border font-bold text-lg"
            aria-label="Приблизить"
          >
            +
          </button>
        </div>
        <div className="text-xs text-muted-foreground">
          Тапни клетку — отметь крестик
        </div>
      </div>
    </div>
  );
}
