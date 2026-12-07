import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { ArrowLeft, Eraser, Grid3X3, Hand, LockKeyhole, Maximize2, Minimize2, Pencil, Undo2 } from 'lucide-react';
import {
  backDoneArray,
  cellsArray,
  knotDoneArray,
  schemeBackstitches,
  schemeKnots,
  schemeTotal,
  setBit,
  stitchedArray,
  xpProgress,
} from '@/lib/store';
import type { Scheme, SchemeProgress } from '@/lib/store';
import { bytesToBase64 } from '@/lib/stitch';
import { threadColorLabel, threadStrandLabel } from '@/lib/dmc';

interface Props {
  scheme: Scheme;
  onBack: () => void;
  onProgress: (schemeId: string, progress: SchemeProgress) => void;
  xp: number;
  leaguePoints: number;
  heroStars: number;
  onActivityDuration: (schemeId: string, seconds: number) => void;
}

type Tool = 'cross' | 'back' | 'knot' | 'hand';
type StitchView = 'all' | 'cross' | 'back' | 'knot';

type HistEntry =
  | { t: 0; ids: number[]; v: number }
  | { t: 1; kind: 'back' | 'knot'; idx: number; v: number };

// Трекер вышивки: сетка крестиков + бэкстич + узелки на canvas.
// Порт прототипа «ХоббиЛига: трекер вышивки» на настоящие данные схемы:
// инструменты (крестики/бэкстич/узелки/рука), карандаш, замок, отмена,
// пинч-зум, сетка 10×10, фильтр по цвету, сохранение прогресса.

export function TrackerScreen({ scheme, onBack, onProgress, xp, leaguePoints, heroStars, onActivityDuration }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  const [stitched, setStitched] = useState<Uint8Array>(() => stitchedArray(scheme));
  const [backDone, setBackDone] = useState<Uint8Array>(() => backDoneArray(scheme));
  const [knotDone, setKnotDone] = useState<Uint8Array>(() => knotDoneArray(scheme));
  const [tool, setTool] = useState<Tool>('cross');
  const stitchView: StitchView = tool === 'hand' ? 'all' : tool;
  const [pencil, setPencil] = useState(true); // true = рисую, false = стираю
  const [locked, setLocked] = useState(false);
  const [grid, setGrid] = useState(true);
  const [filter, setFilter] = useState<number | null>(null);
  const [threadMenuOpen, setThreadMenuOpen] = useState(false);
  const [viewTick, setViewTick] = useState(0);
  const [histLen, setHistLen] = useState(0);
  const [cleanScreen, setCleanScreen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);

  const cells = useMemo(() => cellsArray(scheme), [scheme]);
  const backstitches = useMemo(() => schemeBackstitches(scheme), [scheme]);
  const knots = useMemo(() => schemeKnots(scheme), [scheme]);
  const total = schemeTotal(scheme);

  // Зеркальные refs для обработчиков событий (чтобы не зависеть от замыканий)
  const stitchedRef = useRef(stitched);
  const backDoneRef = useRef(backDone);
  const knotDoneRef = useRef(knotDone);
  const filterRef = useRef(filter);
  const toolRef = useRef(tool);
  const pencilRef = useRef(pencil);
  const lockedRef = useRef(locked);
  stitchedRef.current = stitched;
  backDoneRef.current = backDone;
  knotDoneRef.current = knotDone;
  filterRef.current = filter;
  toolRef.current = tool;
  pencilRef.current = pencil;
  lockedRef.current = locked;

  const V = useRef({ s: 10, ox: 0, oy: 0 });
  const cwRef = useRef(0);
  const chRef = useRef(0);
  const firstFit = useRef(true);
  const P = useRef(new Map<number, { x: number; y: number }>());
  const strokeRef = useRef<number[] | null>(null);
  const pvRef = useRef(0);
  const pendRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const histRef = useRef<HistEntry[]>([]);
  const onActivityDurationRef = useRef(onActivityDuration);
  onActivityDurationRef.current = onActivityDuration;

  useEffect(() => {
    let lastTick = performance.now();
    let wasVisible = document.visibilityState === 'visible';
    let pendingMs = 0;
    const flushVisibleTime = () => {
      const now = performance.now();
      if (wasVisible) pendingMs += Math.max(0, now - lastTick);
      wasVisible = document.visibilityState === 'visible';
      lastTick = now;
      const seconds = Math.floor(pendingMs / 1000);
      if (seconds > 0) {
        onActivityDurationRef.current(scheme.id, seconds);
        pendingMs -= seconds * 1000;
      }
    };
    const onVisibilityChange = () => flushVisibleTime();
    const timer = window.setInterval(flushVisibleTime, 10_000);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      flushVisibleTime();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [scheme.id]);

  const sched = () => setViewTick((t) => t + 1);

  const save = () => {
    onProgress(scheme.id, {
      stitched: bytesToBase64(stitchedRef.current),
      backDone: bytesToBase64(backDoneRef.current),
      knotDone: bytesToBase64(knotDoneRef.current),
    });
  };

  // Сохраняем прогресс при закрытии трекера (если штрих не успели завершить)
  useEffect(() => {
    return () => {
      if (strokeRef.current && strokeRef.current.length) {
        histRef.current.push({ t: 0, ids: strokeRef.current, v: pvRef.current });
        strokeRef.current = null;
      }
      onProgress(scheme.id, {
        stitched: bytesToBase64(stitchedRef.current),
        backDone: bytesToBase64(backDoneRef.current),
        knotDone: bytesToBase64(knotDoneRef.current),
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scheme.id]);

  // --- Статистика ---
  const { done, perColor } = useMemo(() => {
    const n = scheme.colors.length;
    const tot = new Array<number>(n).fill(0);
    const dn = new Array<number>(n).fill(0);
    let d = 0;
    const cellCount = scheme.width * scheme.height;
    for (let i = 0; i < cellCount; i++) {
      const ci = cells[i];
      if (ci === 255 || ci >= n) continue;
      tot[ci]++;
      if ((stitched[i >> 3] >> (i & 7)) & 1) {
        dn[ci]++;
        d++;
      }
    }
    return { done: d, perColor: { tot, dn } };
  }, [cells, stitched, scheme]);

  const colorCountsForTool = useMemo(() => {
    const count = new Array<number>(scheme.colors.length).fill(0);
    const doneCount = new Array<number>(scheme.colors.length).fill(0);

    if (tool === 'cross' || tool === 'hand') {
      for (let i = 0; i < perColor.tot.length; i++) {
        count[i] += perColor.tot[i];
        doneCount[i] += perColor.dn[i];
      }
    }
    if (tool === 'back' || tool === 'hand') {
      for (let i = 0; i < backstitches.length; i++) {
        const color = backstitches[i].color;
        if (color < 0 || color >= count.length) continue;
        count[color]++;
        if ((backDone[i >> 3] >> (i & 7)) & 1) doneCount[color]++;
      }
    }
    if (tool === 'knot' || tool === 'hand') {
      for (let i = 0; i < knots.length; i++) {
        const color = knots[i].color;
        if (color < 0 || color >= count.length) continue;
        count[color]++;
        if ((knotDone[i >> 3] >> (i & 7)) & 1) doneCount[color]++;
      }
    }
    return { count, doneCount };
  }, [tool, scheme.colors.length, perColor, backstitches, backDone, knots, knotDone]);

  const availableColorIndices = useMemo(
    () => colorCountsForTool.count.map((count, i) => (count > 0 ? i : -1)).filter((i) => i >= 0),
    [colorCountsForTool]
  );
  const activeRemaining = colorCountsForTool.count.reduce(
    (sum, count, i) => sum + count - colorCountsForTool.doneCount[i],
    0
  );

  const backDoneCount = useMemo(() => {
    let n = 0;
    for (let i = 0; i < backstitches.length; i++)
      if ((backDone[i >> 3] >> (i & 7)) & 1) n++;
    return n;
  }, [backDone, backstitches]);

  const knotDoneCount = useMemo(() => {
    let n = 0;
    for (let i = 0; i < knots.length; i++)
      if ((knotDone[i >> 3] >> (i & 7)) & 1) n++;
    return n;
  }, [knotDone, knots]);

  const knotTypeStats = useMemo(() => {
    const stats = { frenchTotal: 0, frenchDone: 0, beadTotal: 0, beadDone: 0 };
    knots.forEach((k, i) => {
      const isDone = (knotDone[i >> 3] >> (i & 7)) & 1;
      if (k.kind === 'bead') {
        stats.beadTotal++;
        if (isDone) stats.beadDone++;
      } else {
        stats.frenchTotal++;
        if (isDone) stats.frenchDone++;
      }
    });
    return stats;
  }, [knotDone, knots]);

  // --- Вид: fit / zoom ---
  const fit = () => {
    const cw = cwRef.current;
    const ch = chRef.current;
    if (!cw || !ch) return;
    const s = Math.max(2, Math.min(cw / (scheme.width + 2), ch / (scheme.height + 2)));
    V.current = { s, ox: (cw - scheme.width * s) / 2, oy: (ch - scheme.height * s) / 2 };
  };

  const zoomAt = (p: { x: number; y: number }, k: number) => {
    const s2 = Math.max(2, Math.min(70, V.current.s * k));
    const wx = (p.x - V.current.ox) / V.current.s;
    const wy = (p.y - V.current.oy) / V.current.s;
    V.current.ox = p.x - wx * s2;
    V.current.oy = p.y - wy * s2;
    V.current.s = s2;
  };

  // --- Размер холста: сохраняем координату схемы в центре при повороте/ресайзе ---
  useEffect(() => {
    const wrap = wrapRef.current;
    const cv = canvasRef.current;
    if (!wrap || !cv) return;
    let frame = 0;
    const resize = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const r = wrap.getBoundingClientRect();
        if (!r.width || !r.height) return;
        const oldW = cwRef.current;
        const oldH = chRef.current;
        const oldView = V.current;
        const centerX = oldW ? (oldW / 2 - oldView.ox) / oldView.s : 0;
        const centerY = oldH ? (oldH / 2 - oldView.oy) / oldView.s : 0;
        const dpr = window.devicePixelRatio || 1;
        cwRef.current = r.width;
        chRef.current = r.height;
        cv.width = Math.max(1, Math.round(r.width * dpr));
        cv.height = Math.max(1, Math.round(r.height * dpr));
        if (firstFit.current || !oldW || !oldH) {
          fit();
          firstFit.current = false;
        } else {
          V.current.ox = r.width / 2 - centerX * V.current.s;
          V.current.oy = r.height / 2 - centerY * V.current.s;
        }
        sched();
      });
    };
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', resize);
    window.visualViewport?.addEventListener('resize', resize);
    window.visualViewport?.addEventListener('scroll', resize);
    resize();
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('orientationchange', resize);
      window.visualViewport?.removeEventListener('resize', resize);
      window.visualViewport?.removeEventListener('scroll', resize);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scheme.id]);

  useEffect(() => {
    const updateFullscreen = () => setFullscreen(document.fullscreenElement === document.documentElement);
    document.addEventListener('fullscreenchange', updateFullscreen);
    return () => document.removeEventListener('fullscreenchange', updateFullscreen);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
    } catch {
      // iOS PWA не поддерживает Fullscreen API во всех режимах — доступен чистый экран.
    }
  };

  // --- Отрисовка ---
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv || !cwRef.current || !chRef.current) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cw = cwRef.current;
    const ch = chRef.current;
    const { s, ox, oy } = V.current;
    const W = scheme.width;
    const H = scheme.height;

    const BG = '#f8f4ee';
    const CARD = '#fffefb';
    const FG = '#231503';

    ctx.globalAlpha = 1;
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, cw, ch);
    ctx.fillStyle = CARD;
    ctx.fillRect(ox, oy, W * s, H * s);

    const x0 = Math.max(0, Math.floor(-ox / s));
    const x1 = Math.min(W, Math.ceil((cw - ox) / s));
    const y0 = Math.max(0, Math.floor(-oy / s));
    const y1 = Math.min(H, Math.ceil((ch - oy) / s));

    ctx.font = `${s * 0.62}px Manrope, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (stitchView === 'all' || stitchView === 'cross') {
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
        const i = y * W + x;
        const ci = cells[i];
        if (ci === 255 || ci >= scheme.colors.length) continue;
        const col = scheme.colors[ci];
        const selected = filter !== null && filter === ci;
        const dim = filter !== null && !selected;
        const px = ox + x * s;
        const py = oy + y * s;
        const isDone = (stitched[i >> 3] >> (i & 7)) & 1;
        if (isDone) {
          // Отмеченный крестик становится белым и визуально уходит из неготовой схемы.
          ctx.globalAlpha = dim ? 0.12 : 1;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(px + 0.5, py + 0.5, s - 1, s - 1);
          if (s >= 9) {
            ctx.globalAlpha = dim ? 0.12 : 0.45;
            ctx.fillStyle = FG;
            ctx.fillText(col.symbol, px + s / 2, py + s / 2 + 0.5);
          }
        } else if (selected) {
          // Незашитая выбранная нить остаётся яркой даже на общем плане.
          ctx.globalAlpha = 1;
          ctx.fillStyle = col.hex;
          ctx.fillRect(px + 0.5, py + 0.5, s - 1, s - 1);
          if (s >= 9) {
            ctx.fillStyle = FG;
            ctx.fillText(col.symbol, px + s / 2, py + s / 2 + 0.5);
          }
        } else {
          ctx.globalAlpha = dim ? 0.035 : 1;
          ctx.fillStyle = col.hex;
          ctx.fillRect(px + 0.5, py + 0.5, s - 1, s - 1);
          if (s >= 9) {
            ctx.globalAlpha = dim ? 0.08 : 0.9;
            ctx.fillStyle = FG;
            ctx.fillText(col.symbol, px + s / 2, py + s / 2 + 0.5);
          }
        }
        }
      }
    }

    if (grid) {
      ctx.strokeStyle = FG;
      ctx.lineWidth = 1;
      if (s >= 7) {
        ctx.globalAlpha = 0.13;
        ctx.beginPath();
        for (let x = x0; x <= x1; x++) {
          ctx.moveTo(ox + x * s, oy + y0 * s);
          ctx.lineTo(ox + x * s, oy + y1 * s);
        }
        for (let y = y0; y <= y1; y++) {
          ctx.moveTo(ox + x0 * s, oy + y * s);
          ctx.lineTo(ox + x1 * s, oy + y * s);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = s >= 7 ? 1.6 : 1;
      ctx.beginPath();
      for (let x = Math.ceil(x0 / 10) * 10; x <= x1; x += 10) {
        ctx.moveTo(ox + x * s, oy + y0 * s);
        ctx.lineTo(ox + x * s, oy + y1 * s);
      }
      for (let y = Math.ceil(y0 / 10) * 10; y <= y1; y += 10) {
        ctx.moveTo(ox + x0 * s, oy + y * s);
        ctx.lineTo(ox + x1 * s, oy + y * s);
      }
      ctx.stroke();
      if (s >= 6) {
        ctx.globalAlpha = 0.7;
        ctx.fillStyle = FG;
        ctx.font = '10px Manrope, system-ui, sans-serif';
        for (let x = Math.ceil(x0 / 10) * 10; x <= x1; x += 10)
          ctx.fillText(String(x), ox + x * s, Math.max(8, oy - 6));
        for (let y = Math.ceil(y0 / 10) * 10; y <= y1; y += 10)
          ctx.fillText(String(y), Math.max(10, ox - 10), oy + y * s);
      }
    }

    // Подсказка длины незашитого одноцветного отрезка в строке.
    // Рисуем только для выбранного цвета и длинных отрезков (5+ крестиков).
    if (filter !== null && (stitchView === 'all' || stitchView === 'cross')) {
      for (let y = y0; y < y1; y++) {
        let x = 0;
        while (x < W) {
          const i = y * W + x;
          const ci = cells[i];
          const isDone = (stitched[i >> 3] >> (i & 7)) & 1;
          if (ci !== filter || isDone) {
            x++;
            continue;
          }

          const start = x;
          while (x < W) {
            const index = y * W + x;
            const sameColor = cells[index] === filter;
            const done = (stitched[index >> 3] >> (index & 7)) & 1;
            if (!sameColor || done) break;
            x++;
          }
          const hintStart = Math.max(start, x0);
          const runLength = x - hintStart;
          if (runLength <= 4 || hintStart >= x1) continue;

          const fontSize = Math.max(8, Math.min(12, s * 0.72));
          const px = ox + hintStart * s;
          const py = oy + y * s + s / 2;
          ctx.save();
          ctx.globalAlpha = 1;
          ctx.font = `700 ${fontSize}px Manrope, system-ui, sans-serif`;
          ctx.textAlign = 'right';
          ctx.textBaseline = 'middle';
          ctx.lineJoin = 'round';
          ctx.lineWidth = Math.max(2, fontSize * 0.24);
          ctx.strokeStyle = 'rgba(255,255,255,0.96)';
          ctx.strokeText(String(runLength), Math.max(fontSize, px - 2), py);
          ctx.fillStyle = '#174967';
          ctx.fillText(String(runLength), Math.max(fontSize, px - 2), py);
          ctx.restore();
        }
      }
    }

    for (let bi = 0; bi < backstitches.length; bi++) {
      if (stitchView !== 'all' && stitchView !== 'back') continue;
      const b = backstitches[bi];
      const dim = filter !== null && filter !== b.color;
      const isDone = (backDone[bi >> 3] >> (bi & 7)) & 1;
      ctx.strokeStyle = scheme.colors[b.color]?.hex ?? '#999';
      ctx.lineCap = 'round';
      ctx.globalAlpha = dim ? 0.15 : isDone ? 1 : 0.7;
      ctx.lineWidth = isDone ? Math.max(2.5, s * 0.16) : Math.max(1.5, s * 0.08);
      ctx.setLineDash(isDone ? [] : [s * 0.3, s * 0.22]);
      ctx.beginPath();
      ctx.moveTo(ox + b.x1 * s, oy + b.y1 * s);
      ctx.lineTo(ox + b.x2 * s, oy + b.y2 * s);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    for (let ki = 0; ki < knots.length; ki++) {
      if (stitchView !== 'all' && stitchView !== 'knot') continue;
      const k = knots[ki];
      const dim = filter !== null && filter !== k.color;
      const isDone = (knotDone[ki >> 3] >> (ki & 7)) & 1;
      const cx = ox + (k.x + 0.5) * s;
      const cy = oy + (k.y + 0.5) * s;
      ctx.globalAlpha = dim ? 0.2 : 1;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(2.5, s * 0.27), 0, Math.PI * 2);
      if (isDone) {
        ctx.fillStyle = scheme.colors[k.color]?.hex ?? '#999';
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(245,159,0,.18)';
        ctx.fill();
        ctx.strokeStyle = FG;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }, [stitched, backDone, knotDone, filter, grid, stitchView, viewTick, cells, backstitches, knots, scheme]);

  // --- Колесо мыши: зум (непассивный слушатель, чтобы preventDefault сработал) ---
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = cv.getBoundingClientRect();
      zoomAt({ x: e.clientX - r.left, y: e.clientY - r.top }, e.deltaY < 0 ? 1.15 : 1 / 1.15);
      sched();
    };
    cv.addEventListener('wheel', onWheel, { passive: false });
    return () => cv.removeEventListener('wheel', onWheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- Рисование ---
  const okc = (c: number) => filterRef.current === null || filterRef.current === c;

  const setCross = (i: number, v: number): boolean => {
    const cur = stitchedRef.current;
    if (((cur[i >> 3] >> (i & 7)) & 1) === v) return false;
    const next = cur.slice();
    setBit(next, i, v === 1);
    stitchedRef.current = next;
    setStitched(next);
    return true;
  };

  const cellAt = (x: number, y: number): number => {
    if (stitchView !== 'all' && stitchView !== 'cross') return -1;
    const cx = Math.floor((x - V.current.ox) / V.current.s);
    const cy = Math.floor((y - V.current.oy) / V.current.s);
    if (cx < 0 || cy < 0 || cx >= scheme.width || cy >= scheme.height) return -1;
    const i = cy * scheme.width + cx;
    const ci = cells[i];
    return ci !== 255 && ci < scheme.colors.length && okc(ci) ? i : -1;
  };

  const paintCell = (i: number) => {
    if (setCross(i, pvRef.current)) {
      strokeRef.current?.push(i);
      sched();
    }
  };

  const pick = (x: number, y: number, want: number) => {
    const gx = (x - V.current.ox) / V.current.s;
    const gy = (y - V.current.oy) / V.current.s;
    const thr = Math.max(0.35, 12 / V.current.s);
    let best: { kind: 'back' | 'knot'; idx: number } | null = null;
    let bd = thr;
    if (toolRef.current === 'back' && (stitchView === 'all' || stitchView === 'back')) {
      for (let bi = 0; bi < backstitches.length; bi++) {
        const o = backstitches[bi];
        if (!okc(o.color)) continue;
        const dx = o.x2 - o.x1;
        const dy = o.y2 - o.y1;
        const len2 = dx * dx + dy * dy;
        const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((gx - o.x1) * dx + (gy - o.y1) * dy) / len2));
        const d = Math.hypot(gx - o.x1 - t * dx, gy - o.y1 - t * dy);
        if (d < bd) {
          bd = d;
          best = { kind: 'back', idx: bi };
        }
      }
    }
    if (toolRef.current === 'knot' && (stitchView === 'all' || stitchView === 'knot')) {
      for (let ki = 0; ki < knots.length; ki++) {
        const o = knots[ki];
        if (!okc(o.color)) continue;
        const d = Math.hypot(gx - o.x - 0.5, gy - o.y - 0.5);
        if (d < bd) {
          bd = d;
          best = { kind: 'knot', idx: ki };
        }
      }
    }
    if (!best) return;
    if (best.kind === 'back') {
      const cur = backDoneRef.current;
      if (((cur[best.idx >> 3] >> (best.idx & 7)) & 1) === want) return;
      const next = cur.slice();
      setBit(next, best.idx, want === 1);
      backDoneRef.current = next;
      setBackDone(next);
    } else {
      const cur = knotDoneRef.current;
      if (((cur[best.idx >> 3] >> (best.idx & 7)) & 1) === want) return;
      const next = cur.slice();
      setBit(next, best.idx, want === 1);
      knotDoneRef.current = next;
      setKnotDone(next);
    }
    histRef.current.push({ t: 1, kind: best.kind, idx: best.idx, v: want });
    setHistLen(histRef.current.length);
    save();
    sched();
  };

  const startPaint = (id: number) => {
    const p = P.current.get(id);
    if (!p || P.current.size !== 1 || toolRef.current === 'hand' || lockedRef.current) return;
    pvRef.current = pencilRef.current ? 1 : 0;
    if (toolRef.current === 'cross') {
      strokeRef.current = [];
      const i = cellAt(p.x, p.y);
      if (i >= 0) paintCell(i);
    } else {
      pick(p.x, p.y, pvRef.current);
    }
  };

  const posOf = (e: React.PointerEvent) => {
    const r = canvasRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const onPointerDown = (e: React.PointerEvent) => {
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    P.current.set(e.pointerId, posOf(e));
    if (P.current.size > 1) {
      if (pendRef.current) {
        clearTimeout(pendRef.current);
        pendRef.current = null;
      }
      if (strokeRef.current && strokeRef.current.length) {
        histRef.current.push({ t: 0, ids: strokeRef.current, v: pvRef.current });
        setHistLen(histRef.current.length);
      }
      strokeRef.current = null;
      return;
    }
    if (toolRef.current === 'hand' || lockedRef.current) return;
    pendRef.current = setTimeout(() => startPaint(e.pointerId), 110);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const o = P.current.get(e.pointerId);
    if (!o) return;
    const n = posOf(e);
    if (P.current.size === 2) {
      const [a, b] = [...P.current.values()];
      const pd = Math.hypot(a.x - b.x, a.y - b.y);
      const pc = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      P.current.set(e.pointerId, n);
      const [q, r] = [...P.current.values()];
      const nd = Math.hypot(q.x - r.x, q.y - r.y);
      const nc = { x: (q.x + r.x) / 2, y: (q.y + r.y) / 2 };
      if (pd > 0) zoomAt(pc, nd / pd);
      V.current.ox += nc.x - pc.x;
      V.current.oy += nc.y - pc.y;
    } else {
      if (toolRef.current === 'hand' || lockedRef.current) {
        V.current.ox += n.x - o.x;
        V.current.oy += n.y - o.y;
      } else if (toolRef.current === 'cross' && strokeRef.current) {
        const i = cellAt(n.x, n.y);
        if (i >= 0) paintCell(i);
      }
      P.current.set(e.pointerId, n);
    }
    sched();
  };

  const onPointerUp = (e: React.PointerEvent) => {
    if (pendRef.current) {
      clearTimeout(pendRef.current);
      pendRef.current = null;
      if (e.type === 'pointerup') startPaint(e.pointerId);
    }
    P.current.delete(e.pointerId);
    if (!P.current.size) {
      if (strokeRef.current) {
        if (strokeRef.current.length) {
          histRef.current.push({ t: 0, ids: strokeRef.current, v: pvRef.current });
          setHistLen(histRef.current.length);
          save();
        }
        strokeRef.current = null;
      }
    }
  };

  const undo = () => {
    const h = histRef.current.pop();
    if (!h) return;
    setHistLen(histRef.current.length);
    if (h.t === 0) {
      const cur = stitchedRef.current.slice();
      for (const i of h.ids) setBit(cur, i, h.v === 0);
      stitchedRef.current = cur;
      setStitched(cur);
    } else if (h.kind === 'back') {
      const cur = backDoneRef.current.slice();
      setBit(cur, h.idx, h.v === 0);
      backDoneRef.current = cur;
      setBackDone(cur);
    } else {
      const cur = knotDoneRef.current.slice();
      setBit(cur, h.idx, h.v === 0);
      knotDoneRef.current = cur;
      setKnotDone(cur);
    }
    save();
    sched();
  };

  const scoreDone = done + backDoneCount * 0.5 + knotDoneCount;
  const scoreTotal = total + backstitches.length * 0.5 + knots.length;
  const pct = scoreTotal ? Math.round((scoreDone / scoreTotal) * 100) : 0;
  const xpInfo = xpProgress(xp);
  const filterColor = filter === null ? null : scheme.colors[filter] ?? null;

  return (
    <div className={`tracker-screen fixed inset-0 z-50 flex h-[100dvh] w-[100dvw] overflow-hidden bg-[#0c1624] text-slate-100 ${cleanScreen ? 'tracker-clean' : ''}`} style={{ '--background': '220 50% 9%', '--foreground': '210 30% 96%', '--card': '215 40% 15%', '--card-foreground': '210 30% 96%', '--muted': '215 35% 21%', '--muted-foreground': '215 18% 72%', '--border': '210 30% 28%', '--input': '210 30% 28%', '--primary': '196 90% 72%', '--primary-foreground': '220 50% 10%' } as CSSProperties}>
      <div className="tracker-sidebar">
        <section className="tracker-header">
          <div className="flex min-w-0 items-center gap-2">
            <button onClick={onBack} className="tracker-icon-button" aria-label="Назад"><ArrowLeft size={19} /></button>
            <div className="min-w-0 flex-1">
              <div className="truncate font-display text-base leading-tight">{scheme.name}</div>
              <div className="text-[10px] text-slate-400">{scheme.width}×{scheme.height} · {scheme.colors.length} цветов</div>
            </div>
            <div className="shrink-0 text-right">
              <div className="font-display text-lg leading-tight">{pct}%</div>
              <div className="text-[9px] text-slate-400">{scoreDone.toLocaleString('ru-RU')} / {scoreTotal.toLocaleString('ru-RU')}</div>
            </div>
            <button onClick={() => setCleanScreen(true)} className="tracker-icon-button" aria-label="Чистый экран"><Maximize2 size={17} /></button>
            <button onClick={() => void toggleFullscreen()} className="tracker-icon-button" aria-label={fullscreen ? 'Выйти из полноэкранного режима' : 'Полноэкранный режим'}>{fullscreen ? <Minimize2 size={17} /> : <Maximize2 size={17} />}</button>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-800"><div className="h-full rounded-full bg-sky-300 transition-all" style={{ width: `${pct}%` }} /></div>
          <div className="mt-1 truncate text-[10px] text-slate-400">
            ✕ {done.toLocaleString('ru-RU')}/{total.toLocaleString('ru-RU')} · +1 XP за крестик
            {backstitches.length > 0 && ` · бэкстич ${backDoneCount}/${backstitches.length}`}
            {knotTypeStats.frenchTotal > 0 && ` · узелки ${knotTypeStats.frenchDone}/${knotTypeStats.frenchTotal}`}
            {knotTypeStats.beadTotal > 0 && ` · бисер ${knotTypeStats.beadDone}/${knotTypeStats.beadTotal}`}
          </div>
          <div className="tracker-xp-panel mt-2 rounded-lg border border-sky-200/15 bg-[#142235] px-2.5 py-1.5 text-[10px]">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-sky-100">Ур. {xpInfo.level} · {xp.toLocaleString('ru-RU')} XP</span>
              <span className="text-slate-300">Лига {leaguePoints.toLocaleString('ru-RU')} · ★ {heroStars}/5</span>
            </div>
            <div className="mt-1 flex items-center gap-2 text-[9px] text-slate-400">
              <div className="h-1 flex-1 overflow-hidden rounded-full bg-slate-950/70"><div className="h-full rounded-full bg-gradient-to-r from-sky-500 to-cyan-100" style={{ width: `${xpInfo.progress * 100}%` }} /></div>
              <span className="shrink-0">ещё {xpInfo.nextLevelXp - xp} XP</span>
            </div>
          </div>

          <div className="tracker-selects mt-2 grid grid-cols-2 gap-2">
            <div className="relative min-w-0">
              <button type="button" aria-label="Фильтр по номеру нити" aria-expanded={threadMenuOpen} onClick={() => setThreadMenuOpen((open) => !open)} className="w-full min-w-0 rounded-lg border bg-[#142235] px-2 py-2 text-left text-[11px] font-bold flex items-center gap-2">
                {filterColor ? <><span className="h-4 w-4 shrink-0 rounded-full border" style={{ backgroundColor: filterColor.hex }} /><span className="truncate flex-1">{threadColorLabel(filterColor)}</span><span className="text-slate-400">{threadStrandLabel(filterColor)}</span></> : <span className="truncate flex-1">Все нити · {activeRemaining.toLocaleString('ru-RU')}</span>}
                <span aria-hidden="true">⌄</span>
              </button>
              {threadMenuOpen && <div className="absolute left-0 right-0 top-full z-50 mt-1 max-h-64 overflow-y-auto rounded-xl border bg-[#142235] shadow-xl">
                <button type="button" onClick={() => { setFilter(null); setThreadMenuOpen(false); }} className={`w-full border-b p-2 text-left text-xs font-bold hover:bg-slate-700 ${filter === null ? 'bg-slate-700' : ''}`}>Все нити · {activeRemaining.toLocaleString('ru-RU')}</button>
                {availableColorIndices.map((i) => {
                  const c = scheme.colors[i];
                  const remaining = colorCountsForTool.count[i] - colorCountsForTool.doneCount[i];
                  return <button type="button" key={`${c.hex}-${i}`} onClick={() => { setFilter(i); setThreadMenuOpen(false); }} className={`flex w-full items-center gap-2 border-b p-2 text-left last:border-0 hover:bg-slate-700 ${filter === i ? 'bg-slate-700' : ''}`} title={`${threadColorLabel(c)} · ${threadStrandLabel(c)} нити`}>
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-sm font-bold" style={{ backgroundColor: c.hex }}>{c.symbol}</span>
                    <span className="min-w-0 flex-1"><span className="block truncate text-xs font-bold">{threadColorLabel(c)}</span><span className="block text-[10px] text-slate-400">{threadStrandLabel(c)} нити · {remaining.toLocaleString('ru-RU')}</span></span>
                  </button>;
                })}
              </div>}
            </div>
            <select aria-label="Выбор типа стежка" value={tool} onChange={(e) => { setTool(e.target.value as Tool); setFilter(null); setThreadMenuOpen(false); }} className="min-w-0 rounded-lg border bg-[#142235] px-2 py-2 text-[11px] font-bold">
              <option value="cross">Крестики · {Math.max(0, total - done)}</option>
              <option value="back" disabled={!backstitches.length}>Бэкстич · {backstitches.length - backDoneCount}</option>
              <option value="knot" disabled={!knots.length}>Узелки · {knots.length - knotDoneCount}</option>
              <option value="hand">Рука / перемещение</option>
            </select>
          </div>
          {filter !== null && scheme.colors[filter] && <div className="mt-1 text-[10px] text-slate-400">Выделена нить {threadColorLabel(scheme.colors[filter])}</div>}
        </section>

        <section className="tracker-tools">
          <div className="tracker-action-row">
            <button onClick={() => setPencil((p) => !p)} className={`tracker-tool-button ${pencil && !locked ? 'is-active' : ''}`} aria-pressed={pencil} aria-label={pencil ? 'Режим карандаша: рисую' : 'Режим карандаша: стираю'} title={pencil ? 'Карандаш: рисую' : 'Карандаш: стираю'}>{pencil ? <Pencil size={17} /> : <Eraser size={17} />}<span>{pencil ? 'Рисую' : 'Стираю'}</span></button>
            <button onClick={() => setLocked((l) => !l)} className={`tracker-tool-button ${locked ? 'is-active' : ''}`} aria-pressed={locked} aria-label={locked ? 'Отключить замок перемещения' : 'Включить замок перемещения'} title={locked ? 'Замок включён' : 'Замок выключен'}>{locked ? <LockKeyhole size={17} /> : <Hand size={17} />}<span>{locked ? 'Замок' : 'Панорама'}</span></button>
            <button onClick={() => { fit(); sched(); }} className="tracker-tool-button" aria-label="Показать всю схему" title="Вся схема"><Grid3X3 size={17} /><span>Схема</span></button>
            <button onClick={() => setGrid((g) => !g)} className={`tracker-tool-button ${grid ? 'is-active' : ''}`} aria-label={grid ? 'Скрыть сетку' : 'Показать сетку'} title="Сетка 10×10"><Grid3X3 size={17} /><span>Сетка</span></button>
            <button onClick={undo} disabled={histLen === 0} className="tracker-tool-button" aria-label="Отменить последнее действие" title="Отменить"><Undo2 size={17} /><span>Отмена</span></button>
          </div>
        </section>
      </div>

      <div ref={wrapRef} className="tracker-canvas-wrap relative min-h-0 flex-1 overflow-hidden">
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full touch-none select-none" style={{ touchAction: 'none', overscrollBehavior: 'none', userSelect: 'none', WebkitUserSelect: 'none' }} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} />
      </div>

      {cleanScreen && <div className="tracker-clean-controls">
        <button onClick={() => setCleanScreen(false)} className="tracker-clean-back" aria-label="Вернуть панели"><Minimize2 size={18} /><span>Панели</span></button>
        <div className="flex gap-2">
          <button onClick={() => setLocked((value) => !value)} className="tracker-clean-toggle" aria-label={locked ? 'Отключить замок' : 'Включить замок'} title={locked ? 'Замок включён' : 'Панорамирование'}>{locked ? <LockKeyhole size={19} /> : <Hand size={19} />}</button>
          <button onClick={() => setPencil((value) => !value)} className={`tracker-clean-toggle ${pencil ? 'is-active' : ''}`} aria-pressed={pencil} aria-label={pencil ? 'Переключить на стирание' : 'Переключить на рисование'} title={pencil ? 'Карандаш' : 'Ластик'}>{pencil ? <Pencil size={19} /> : <Eraser size={19} />}</button>
        </div>
      </div>}
    </div>
  );
}
