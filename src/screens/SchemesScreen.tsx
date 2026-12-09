import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { ArrowLeft, Check, CircleDashed, FileImage, Grid3X3, Snowflake, Spool, Sparkles, Trash2, Upload } from 'lucide-react';
import {
  cellsArray,
  countStitched,
  makeId,
  usePersistent,
  schemeWorkDone,
  schemeWorkTotal,
} from '@/lib/store';
import type { Scheme } from '@/lib/store';
import {
  bytesToBase64,
  imageToScheme,
  multiplierForColors,
} from '@/lib/stitch';
import type { SchemeData } from '@/lib/stitch';
import { threadColorLabel, threadStrandLabel } from '@/lib/dmc';
import { parseXsd, xsdToSchemeData } from '@/lib/xsd';
import type { XsdScheme } from '@/lib/xsd';

interface Props {
  schemes: Scheme[];
  setSchemes: (v: Scheme[] | ((p: Scheme[]) => Scheme[])) => void;
  onOpenTracker: (id: string) => void;
  onDeleteScheme: (id: string) => void;
  onBack: () => void;
}

export function SchemesScreen({ schemes, setSchemes, onOpenTracker, onDeleteScheme, onBack }: Props) {
  const [wizard, setWizard] = useState(false);
  const [sourcePickerOpen, setSourcePickerOpen] = useState(false);
  const [initialFile, setInitialFile] = useState<File | null>(null);
  const sourceFileRef = useRef<HTMLInputElement>(null);
  const [selectedSchemeId, setSelectedSchemeId] = usePersistent<string | null>('hobbyleague:active-scheme', schemes[0]?.id ?? null);

  useEffect(() => {
    if (!schemes.some((scheme) => scheme.id === selectedSchemeId)) {
      setSelectedSchemeId(schemes[0]?.id ?? null);
    }
  }, [schemes, selectedSchemeId]);

  const crossTotal = schemes.reduce((sum, scheme) => sum + countStitched(scheme), 0);
  const threadTotal = new Set(schemes.flatMap((scheme) => scheme.colors
    .filter((color) => color.count > 0)
    .map((color) => color.blend?.length
      ? color.blend.map((part) => `${part.brand}-${part.number}-${part.strands}`).join('+')
      : `${color.brand ?? 'DMC'}-${color.number ?? color.hex}`))).size;

  return (
    <div className="relative min-h-dvh overflow-x-hidden bg-[#0c1624] font-montserrat text-slate-100">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(103,191,235,0.17),transparent_42%),linear-gradient(180deg,#0c1624_0%,#101e30_52%,#091522_100%)]" />
      <main className="relative mx-auto min-h-dvh w-full max-w-[430px] px-4 pb-40 pt-[max(12px,env(safe-area-inset-top))]">
        <header className="relative z-30 -mx-4 mb-5 flex min-h-[70px] items-center gap-2 rounded-b-2xl border-x border-b border-sky-100/20 bg-gradient-to-b from-[#172536]/90 to-[#101b29]/85 px-3 py-2 shadow-[0_8px_25px_rgba(0,0,0,0.24)]">
          <button onClick={onBack} aria-label="Назад" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/25 bg-sky-100/15 text-sky-50 shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_5px_14px_rgba(0,0,0,0.18)] backdrop-blur-md"><ArrowLeft className="h-5 w-5" /></button>
          <h1 className="min-w-0 flex-1 truncate font-hero text-[25px] font-semibold leading-none text-sky-50">Выбор схемы</h1>
          <div className="flex min-w-[106px] flex-col gap-1">
            <ResourcePill icon={<Grid3X3 className="h-3.5 w-3.5" />} value={`${crossTotal.toLocaleString('ru-RU')} кр.`} />
            <ResourcePill icon={<Spool className="h-3.5 w-3.5" />} value={`${threadTotal} нитей`} />
          </div>
        </header>

        <section className="mb-6 rounded-3xl border border-sky-200/25 bg-gradient-to-b from-[#172536]/90 to-[#101b29]/95 p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.13),0_12px_28px_rgba(0,0,0,0.34)] backdrop-blur-md">
          <button onClick={() => setSourcePickerOpen(true)} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); const file = event.dataTransfer.files?.[0]; if (file) { setInitialFile(file); setWizard(true); setSourcePickerOpen(false); } }} className="group flex w-full flex-col items-center justify-center rounded-[20px] border border-dashed border-sky-200/35 bg-sky-100/[0.035] px-4 py-5 text-center transition hover:border-cyan-100/60 hover:bg-sky-100/[0.07]">
            <span className="relative mb-2.5 flex h-14 w-14 items-center justify-center rounded-full border border-sky-100/25 bg-gradient-to-b from-sky-100/15 to-cyan-300/5 text-cyan-100 shadow-[0_0_24px_rgba(125,211,252,0.18),inset_0_1px_0_rgba(255,255,255,0.18)]">
              <CircleDashed className="absolute h-10 w-10 stroke-[1.2]" />
              <FileImage className="h-5 w-5 drop-shadow-[0_0_8px_rgba(125,211,252,0.75)]" />
              <Sparkles className="absolute -right-1 -top-1 h-4 w-4 text-sky-100" />
            </span>
            <span className="font-hero text-[21px] font-semibold leading-none text-sky-50">Загрузить схему</span>
            <span className="mt-1.5 text-[11px] text-slate-300/85">Выберите файл схемы с устройства</span>
            <span className="mt-3 inline-flex h-9 items-center gap-2 rounded-xl border border-sky-100/30 bg-gradient-to-b from-sky-100/20 to-sky-400/10 px-4 text-[11px] font-bold text-sky-50 shadow-[0_0_14px_rgba(125,211,252,0.14)] transition group-hover:border-cyan-100/60">
              <Upload className="h-3.5 w-3.5" /> Выбрать файл
            </span>
          </button>
        </section>

        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-hero text-[19px] font-semibold leading-snug text-sky-50">Мои схемы</h2>
            {schemes.length > 0 && <span className="text-[10px] tabular-nums text-sky-100/60">{schemes.length}</span>}
          </div>
          <div className="space-y-3">
            {schemes.map((scheme) => {
              const workDone = schemeWorkDone(scheme);
              const workTotal = schemeWorkTotal(scheme);
              const progress = workTotal ? Math.min(100, Math.round((workDone / workTotal) * 100)) : 0;
              const complete = workTotal > 0 && workDone >= workTotal;
              const isNew = !complete && Date.now() - scheme.createdAt < 24 * 60 * 60 * 1000;
              const selected = selectedSchemeId === scheme.id;
              return (
                <article key={scheme.id} className={`relative overflow-hidden rounded-2xl border bg-gradient-to-b from-[#172536]/90 to-[#101b29]/95 p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_8px_22px_rgba(0,0,0,0.23)] backdrop-blur-md transition ${selected ? 'border-cyan-100/55 shadow-[0_0_18px_rgba(125,211,252,0.14),inset_0_1px_0_rgba(255,255,255,0.1)]' : 'border-sky-200/20'}`}>
                  <button onClick={() => setSelectedSchemeId(scheme.id)} aria-pressed={selected} className="flex w-full items-center gap-3 text-left">
                    <SchemeThumbnail scheme={scheme} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-hero text-[19px] font-semibold leading-tight text-slate-50">{scheme.name}</span>
                      <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-slate-950/75 ring-1 ring-sky-100/10">
                        <span className="block h-full rounded-full bg-gradient-to-r from-sky-500 via-cyan-200 to-white shadow-[0_0_10px_rgba(125,211,252,0.8)] transition-all" style={{ width: `${progress}%` }} />
                      </span>
                      <span className="mt-1.5 flex items-center justify-between gap-2">
                        <span className="text-[9px] text-slate-400">{complete ? 'Готова' : `${progress}%`}</span>
                        {isNew && <span className="rounded-full border border-cyan-100/20 bg-cyan-100/10 px-2 py-0.5 text-[8px] font-semibold text-cyan-100">Новая</span>}
                      </span>
                    </span>
                    {selected && <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-cyan-100/35 bg-cyan-100/15 text-cyan-50"><Check className="h-3.5 w-3.5" /></span>}
                  </button>
                  <button type="button" aria-label={`Удалить схему ${scheme.name}`} title="Удалить схему" onClick={() => { if (window.confirm(`Удалить схему «${scheme.name}»? Это действие нельзя отменить.`)) onDeleteScheme(scheme.id); }} className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full border border-white/10 bg-slate-950/35 text-slate-400 transition hover:text-rose-200">
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </article>
              );
            })}
          </div>
        </section>

        <footer className="fixed left-1/2 z-20 w-full max-w-[430px] -translate-x-1/2 px-4 visual-above-app-nav">
          <button type="button" disabled={!selectedSchemeId} onClick={() => selectedSchemeId && onOpenTracker(selectedSchemeId)} className="relative flex h-[52px] w-full items-center justify-center overflow-hidden rounded-2xl border border-[#dcf8ff]/90 bg-gradient-to-b from-[#c4f4ff] via-[#85dcf7] to-[#5cbce3] text-[15px] font-extrabold tracking-[0.08em] text-[#0c2740] shadow-[0_0_26px_rgba(125,211,252,0.48),inset_0_2px_4px_rgba(255,255,255,0.85)] transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45">
            <Snowflake className="absolute left-3 h-4 w-4 text-white/65" />
            НАЧАТЬ ВЫШИВАТЬ
            <Snowflake className="absolute right-3 h-4 w-4 text-white/65" />
          </button>
        </footer>

        {sourcePickerOpen && (
          <div className="fixed inset-0 z-40 flex items-end justify-center bg-slate-950/65 px-4 pb-[max(18px,env(safe-area-inset-bottom))] backdrop-blur-sm visual-safe-scroll" role="presentation" onClick={() => setSourcePickerOpen(false)}>
            <section role="dialog" aria-modal="true" aria-labelledby="upload-source-title" className="w-full max-w-[430px] rounded-[26px] border border-sky-100/25 bg-gradient-to-b from-[#1a2b40] to-[#101b29] p-4 shadow-[0_18px_50px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.12)]" onClick={(event) => event.stopPropagation()}>
              <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-sky-100/25" />
              <h2 id="upload-source-title" className="text-center font-hero text-[23px] font-semibold text-sky-50">Откуда загрузить схему?</h2>
              <p className="mt-1 text-center text-[11px] text-slate-300">Выберите файл на устройстве</p>
              <button type="button" onClick={() => sourceFileRef.current?.click()} className="mt-5 flex min-h-14 w-full items-center gap-3 rounded-2xl border border-sky-100/30 bg-sky-100/[0.08] px-4 text-left text-sm font-semibold text-sky-50 transition hover:bg-sky-100/[0.13]">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-sky-100/20 bg-sky-100/10 text-cyan-100"><Upload className="h-4 w-4" /></span>
                <span className="flex-1">Файлы с телефона<span className="mt-0.5 block text-[9px] font-normal text-slate-400">XSD или изображение схемы</span></span>
                <ArrowLeft className="h-4 w-4 rotate-180 text-sky-100/60" />
              </button>
              <button type="button" onClick={() => setSourcePickerOpen(false)} className="mt-2 h-10 w-full rounded-xl text-xs font-semibold text-slate-300 hover:bg-white/5">Отмена</button>
              <input ref={sourceFileRef} type="file" className="hidden" onChange={(event) => {
                const pickedFile = event.target.files?.[0];
                if (pickedFile) {
                  setInitialFile(pickedFile);
                  setWizard(true);
                  setSourcePickerOpen(false);
                }
                event.target.value = '';
              }} />
            </section>
          </div>
        )}

        {wizard && (
          <UploadWizard
            initialFile={initialFile}
            onClose={() => { setWizard(false); setInitialFile(null); }}
            onSave={(scheme) => {
              setSchemes((prev) => [...prev, scheme]);
              setWizard(false);
              setInitialFile(null);
              onOpenTracker(scheme.id);
            }}
          />
        )}
      </main>
    </div>
  );
}

function ResourcePill({ icon, value }: { icon: ReactNode; value: string }) {
  return <span className="flex items-center justify-between gap-1.5 rounded-full border border-sky-100/15 bg-slate-950/35 px-2 py-1 text-[9px] text-sky-50/90 shadow-inner backdrop-blur-md"><span className="text-sky-100">{icon}</span><span className="whitespace-nowrap tabular-nums">{value}</span></span>;
}

function SchemeThumbnail({ scheme }: { scheme: Scheme }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;
    const size = 96;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    context.scale(dpr, dpr);
    context.clearRect(0, 0, size, size);
    const cells = cellsArray(scheme);
    const step = Math.max(1, Math.ceil(Math.max(scheme.width, scheme.height) / 110));
    const cellW = size / scheme.width;
    const cellH = size / scheme.height;
    for (let y = 0; y < scheme.height; y += step) {
      for (let x = 0; x < scheme.width; x += step) {
        const index = cells[y * scheme.width + x];
        if (index === undefined || index === 255) continue;
        const thread = scheme.colors[index];
        if (!thread) continue;
        context.fillStyle = thread.hex;
        context.fillRect(x * cellW, y * cellH, cellW * step + 0.15, cellH * step + 0.15);
      }
    }
  }, [scheme]);
  return <span className="flex h-[70px] w-[70px] shrink-0 items-center justify-center overflow-hidden rounded-xl border border-sky-100/20 bg-gradient-to-br from-sky-100/10 to-slate-950/40 p-1.5 shadow-inner"><canvas ref={canvasRef} className="h-full w-full rounded-md" aria-label={`Миниатюра схемы ${scheme.name}`} /></span>;
}

// ---------- Мастер загрузки: картинка → схема ----------

function UploadWizard({
  initialFile,
  onClose,
  onSave,
}: {
  initialFile: File | null;
  onClose: () => void;
  onSave: (s: Scheme) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [gridWidth, setGridWidth] = useState(60);
  const [maxColors, setMaxColors] = useState(24);
  const [result, setResult] = useState<SchemeData | null>(null);
  const [xsdInfo, setXsdInfo] = useState<XsdScheme | null>(null);
  const [busy, setBusy] = useState(false);

  const pick = useCallback(async (f: File) => {
    setFile(f);
    setResult(null);
    // Схема Pattern Maker (XSD): сетка и палитра уже внутри — только читаем
    if (f.name.toLowerCase().endsWith('.xsd')) {
      setBusy(true);
      setPreview(null);
      try {
        const parsed = parseXsd(await f.arrayBuffer());
        setXsdInfo(parsed);
        setResult(xsdToSchemeData(parsed));
        setName((current) => current || parsed.title);
      } catch (e) {
        alert(e instanceof Error ? `Не получилось прочитать XSD: ${e.message}` : 'Не получилось прочитать XSD');
        setFile(null);
      } finally {
        setBusy(false);
      }
      return;
    }
    setXsdInfo(null);
    const imageFile = f.type.startsWith('image/') || /\.(png|jpe?g|webp|heic|heif)$/i.test(f.name);
    if (!imageFile) {
      alert('Формат не распознан. Выбери файл XSD или изображение PNG, JPG, WEBP либо HEIC.');
      setFile(null);
      return;
    }
    setPreview(URL.createObjectURL(f));
    setName((current) => current || f.name.replace(/\.[^.]+$/, ''));
  }, []);

  useEffect(() => {
    if (initialFile) void pick(initialFile);
  }, [initialFile, pick]);

  const convert = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const data = await imageToScheme(file, gridWidth, maxColors);
      setResult(data);
    } catch (error) {
      alert(error instanceof Error
        ? `Не удалось обработать изображение: ${error.message}. Попробуй сохранить его как JPG или PNG.`
        : 'Не удалось обработать изображение. Попробуй сохранить его как JPG или PNG.');
    } finally {
      setBusy(false);
    }
  };

  const mult = result ? multiplierForColors(result.colors.length) : null;

  return (
    <div className="fixed inset-0 z-50 bg-background overflow-y-auto visual-safe-scroll">
      <div className="max-w-[430px] mx-auto px-4 py-6 pb-10">
        <div className="flex items-center justify-between mb-6">
          <h3 className="font-hero text-[24px] font-semibold leading-snug text-sky-50">Новая схема</h3>
          <button
            onClick={onClose}
            className="w-10 h-10 rounded-full bg-muted flex items-center justify-center text-lg"
            aria-label="Закрыть"
          >
            ✕
          </button>
        </div>

        {!preview && !result ? (
          <button
            onClick={() => fileRef.current?.click()}
            className="w-full border-2 border-dashed rounded-3xl p-10 text-center transition hover:bg-muted"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="w-10 h-10 mx-auto mb-2 text-primary" aria-hidden>
              <rect x="3" y="4" width="13" height="16" rx="3" />
              <path d="M16 9l5-3v12l-5-3" strokeLinejoin="round" />
              <circle cx="9.5" cy="11" r="3" />
            </svg>
            <div className="font-bold">Загрузить схему</div>
            <div className="text-xs text-muted-foreground mt-1">
              Файл XSD из Pattern Maker — или картинка, если схемы под рукой нет
            </div>
          </button>
        ) : (
          <div className="space-y-5">
            {preview && (
              <img
                src={preview}
                alt="Предпросмотр"
                className="w-full max-h-56 object-contain rounded-2xl bg-card border"
              />
            )}

            {xsdInfo && result && (
              <div className="bg-card border rounded-3xl p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold">{xsdInfo.title}</span>
                  <span className="bg-primary text-primary-foreground text-xs font-bold px-3 py-1 rounded-full">
                    XSD · {xsdInfo.width}×{xsdInfo.height}
                  </span>
                </div>
                {xsdInfo.author && (
                  <div className="text-xs text-muted-foreground">Автор схемы: {xsdInfo.author}</div>
                )}
                <div className="text-xs text-muted-foreground">
                  Крестиков: {xsdInfo.stats.full.toLocaleString('ru-RU')}
                  {xsdInfo.stats.partial > 0 && ` · мелких стежков: ${xsdInfo.stats.partial}`}
                  {xsdInfo.stats.knots > 0 && ` · узелков: ${xsdInfo.stats.knots}`}
                  {xsdInfo.stats.backstitches > 0 && ` · бэкстича: ${xsdInfo.stats.backstitches}`}
                </div>
                <div className="text-xs text-muted-foreground">
                  Нитки: {result.colors.length} цветов
                </div>
              </div>
            )}

            <div>
              <Label htmlFor="scheme-name">Название схемы</Label>
              <Input
                id="scheme-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="rounded-xl mt-1"
                placeholder="Например, «Котик у окна»"
              />
            </div>

            {!xsdInfo && (
              <>
                <div>
                  <div className="flex justify-between text-sm mb-2">
                    <Label>Ширина схемы</Label>
                    <span className="text-muted-foreground">{gridWidth} крестиков</span>
                  </div>
                  <Slider
                    value={[gridWidth]}
                    onValueChange={([v]) => setGridWidth(v)}
                    min={30}
                    max={120}
                    step={5}
                  />
                  <div className="text-xs text-muted-foreground mt-1">
                    Больше ширина — детальнее и больше крестиков работа
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-sm mb-2">
                    <Label>Цветов в палитре (макс.)</Label>
                    <span className="text-muted-foreground">{maxColors}</span>
                  </div>
                  <Slider
                    value={[maxColors]}
                    onValueChange={([v]) => setMaxColors(v)}
                    min={8}
                    max={64}
                    step={4}
                  />
                </div>
              </>
            )}

            {!xsdInfo && !result ? (
              <Button
                onClick={convert}
                disabled={busy}
                className="w-full rounded-2xl font-bold h-12"
              >
                {busy ? 'Считаю крестики…' : 'Сконвертировать в схему'}
              </Button>
            ) : result ? (
              <>
                <div className="bg-card border rounded-3xl p-4">
                  <div className="flex items-center justify-between mb-3">
                    <span className="font-bold">Палитра: {result.colors.length} цветов</span>
                    <span className="bg-primary text-primary-foreground text-xs font-bold px-3 py-1 rounded-full">
                      ×{mult!.mult.toFixed(1)} · {mult!.label}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground mb-3">
                    {xsdInfo
                      ? 'Показаны номера и названия ниток из файла схемы.'
                      : 'Для каждого цвета подобран ближайший оттенок DMC по изображению. Это приблизительное соответствие — экранный цвет может отличаться от нити.'}
                  </p>
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-56 overflow-y-auto no-scrollbar">
                    {result.colors.map((c) => (
                      <div key={`${c.hex}-${c.number ?? c.brand ?? ''}`} className="text-center min-w-0">
                        <div
                          className="w-full aspect-square rounded-xl border"
                          style={{ backgroundColor: c.hex }}
                          title={`${threadColorLabel(c)} · ${c.hex}`}
                        />
                        <div className="text-[10px] font-bold mt-1 truncate" title={threadColorLabel(c)}>
                          {threadColorLabel(c)}
                        </div>
                        <div className="text-[10px] text-muted-foreground truncate">
                          {c.symbol} · {c.count} стежков · {threadStrandLabel(c)} нити
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                <Button
                  onClick={() =>
                    onSave({
                      id: makeId(),
                      name: name || 'Без названия',
                      width: result.width,
                      height: result.height,
                      colors: result.colors,
                      cells: bytesToBase64(result.cells),
                      stitched: bytesToBase64(new Uint8Array(Math.ceil((result.width * result.height) / 8))),
                      createdAt: Date.now(),
                      filledTotal: result.filledTotal,
                      halfStitches: result.halfStitches,
                      defaultFullStrands: result.defaultFullStrands,
                      defaultHalfStrands: result.defaultHalfStrands,
                      halfDone: bytesToBase64(new Uint8Array(Math.ceil((result.halfStitches?.length ?? 0) / 8))),
                      halfXpCredited: bytesToBase64(new Uint8Array(Math.ceil((result.halfStitches?.length ?? 0) / 8))),
                      backstitches: result.backstitches,
                      knots: result.knots,
                      backDone: bytesToBase64(new Uint8Array(Math.ceil(result.backstitches.length / 8))),
                      knotDone: bytesToBase64(new Uint8Array(Math.ceil(result.knots.length / 8))),
                    })
                  }
                  className="w-full rounded-2xl font-bold h-12"
                >
                  Сохранить и начать вышивать
                </Button>
                {!xsdInfo && (
                  <button
                    onClick={() => setResult(null)}
                    className="w-full text-center text-sm text-muted-foreground py-2"
                  >
                    Изменить настройки
                  </button>
                )}
              </>
            ) : null}
          </div>
        )}

        <input
          ref={fileRef}
          type="file"
          className="hidden"
          onChange={(e) => e.target.files?.[0] && void pick(e.target.files[0])}
        />
      </div>
    </div>
  );
}
