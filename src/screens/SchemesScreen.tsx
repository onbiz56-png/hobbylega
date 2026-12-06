import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Trash2 } from 'lucide-react';
import {
  countBackDone,
  countKnotsDoneOfKind,
  countStitched,
  formatSchemeDate,
  knotsOfKind,
  makeId,
  schemeBackstitches,
  schemeTotal,
  schemeWorkDone,
  schemeWorkTotal,
} from '@/lib/store';
import type { Scheme } from '@/lib/store';
import {
  bytesToBase64,
  demoSchemeData,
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
}

export function SchemesScreen({ schemes, setSchemes, onOpenTracker, onDeleteScheme }: Props) {
  const [wizard, setWizard] = useState(false);

  return (
    <div className="px-4 pt-6 pb-28 max-w-md mx-auto">
      <h2 className="font-display text-2xl mb-4">Мои схемы</h2>

      {schemes.length === 0 && !wizard && (
        <div className="bg-card border rounded-3xl p-8 text-center">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="w-12 h-12 mx-auto mb-3 text-primary" aria-hidden>
            <rect x="3" y="5" width="18" height="15" rx="3" />
            <path d="M3 16l5-5 4 4 3-3 6 5" strokeLinejoin="round" />
            <circle cx="9" cy="9" r="1.6" />
          </svg>
          <div className="font-bold mb-1">Пока пусто</div>
          <p className="text-sm text-muted-foreground mb-5">
            Загрузи свою схему — файл XSD из Pattern Maker, а если его нет под рукой,
            любую картинку: ХоббиЛига сама разобьёт её на крестики.
          </p>
          <Button onClick={() => setWizard(true)} className="rounded-2xl font-bold">
            Загрузить схему
          </Button>
          <button
            onClick={() => {
              const d = demoSchemeData();
              const s: Scheme = {
                id: makeId(),
                name: 'Сердце (демо)',
                width: d.width,
                height: d.height,
                colors: d.colors,
                cells: bytesToBase64(d.cells),
                stitched: bytesToBase64(
                  new Uint8Array(Math.ceil((d.width * d.height) / 8))
                ),
                createdAt: Date.now(),
                backstitches: d.backstitches,
                knots: d.knots,
                backDone: bytesToBase64(new Uint8Array(Math.ceil(d.backstitches.length / 8))),
                knotDone: bytesToBase64(new Uint8Array(Math.ceil(d.knots.length / 8))),
              };
              setSchemes((prev) => [...prev, s]);
              onOpenTracker(s.id);
            }}
            className="mt-3 w-full text-sm font-bold text-primary underline underline-offset-4"
          >
            Попробовать демо-схему «Сердце»
          </button>
        </div>
      )}

      {schemes.length > 0 && (
        <>
          <div className="space-y-3 mb-5">
            {schemes.map((s) => {
              const done = countStitched(s);
              const total = schemeTotal(s);
              const workDone = schemeWorkDone(s);
              const workTotal = schemeWorkTotal(s);
              const backCount = schemeBackstitches(s).length;
              const frenchKnotCount = knotsOfKind(s, 'french-knot').length;
              const beadCount = knotsOfKind(s, 'bead').length;
              const knotCount = frenchKnotCount + beadCount;
              const lastActivity = [...(s.dailyProgress ?? [])]
                .sort((a, b) => a.date.localeCompare(b.date))
                .at(-1);
              const lastActivityCount = lastActivity
                ? lastActivity.crosses + lastActivity.backstitches + lastActivity.frenchKnots + lastActivity.beads
                : 0;
              return (
                <div
                  key={s.id}
                  className="relative bg-card border rounded-3xl p-4 transition hover:bg-muted"
                >
                  <button
                    onClick={() => onOpenTracker(s.id)}
                    className="w-full text-left pr-10"
                  >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-bold truncate">{s.name}</div>
                      <div className="text-xs text-muted-foreground mt-1">
                        {s.width}×{s.height} · {s.colors.length} цветов
                      </div>
                      <div className="text-[11px] text-muted-foreground mt-1">
                        Загружена {formatSchemeDate(s.createdAt)}
                      </div>
                      {lastActivity && lastActivityCount > 0 && (
                        <div className="text-[11px] text-muted-foreground mt-1">
                          Активность {formatSchemeDate(new Date(`${lastActivity.date}T12:00:00`).getTime())} · {lastActivityCount}
                        </div>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-display text-lg">
                        {workTotal ? Math.round((workDone / workTotal) * 100) : 0}%
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {done.toLocaleString('ru-RU')} / {total.toLocaleString('ru-RU')} крестиков
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 h-2 bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary rounded-full transition-all"
                      style={{ width: `${workTotal ? (workDone / workTotal) * 100 : 0}%` }}
                    />
                  </div>
                  {(backCount > 0 || knotCount > 0) && (
                    <div className="text-xs text-muted-foreground mt-2 flex flex-wrap gap-x-3 gap-y-1">
                      {backCount > 0 && <span>Бэкстич {countBackDone(s)} / {backCount}</span>}
                      {frenchKnotCount > 0 && <span>Фр. узелки {countKnotsDoneOfKind(s, 'french-knot')} / {frenchKnotCount}</span>}
                      {beadCount > 0 && <span>Бисер {countKnotsDoneOfKind(s, 'bead')} / {beadCount}</span>}
                    </div>
                  )}
                  </button>
                  <button
                    type="button"
                    aria-label={`Удалить схему ${s.name}`}
                    title="Удалить схему"
                    onClick={() => {
                      if (window.confirm(`Удалить схему «${s.name}»? Это действие нельзя отменить.`)) {
                        onDeleteScheme(s.id);
                      }
                    }}
                    className="absolute top-3 right-3 w-9 h-9 rounded-full flex items-center justify-center text-destructive hover:bg-destructive/10 transition"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
          <Button
            onClick={() => setWizard(true)}
            variant="outline"
            className="w-full rounded-2xl font-bold h-12"
          >
            + Загрузить ещё схему
          </Button>
        </>
      )}

      {wizard && (
        <UploadWizard
          onClose={() => setWizard(false)}
          onSave={(scheme) => {
            setSchemes((prev) => [...prev, scheme]);
            setWizard(false);
            onOpenTracker(scheme.id);
          }}
        />
      )}
    </div>
  );
}

// ---------- Мастер загрузки: картинка → схема ----------

function UploadWizard({
  onClose,
  onSave,
}: {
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

  const pick = async (f: File) => {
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
        if (!name) setName(parsed.title);
      } catch (e) {
        alert(e instanceof Error ? `Не получилось прочитать XSD: ${e.message}` : 'Не получилось прочитать XSD');
        setFile(null);
      } finally {
        setBusy(false);
      }
      return;
    }
    setXsdInfo(null);
    if (!f.type.startsWith('image/')) {
      alert('Это не схема XSD и не картинка. Попробуй другой файл.');
      setFile(null);
      return;
    }
    setPreview(URL.createObjectURL(f));
    if (!name) setName(f.name.replace(/\.[^.]+$/, ''));
  };

  const convert = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const data = await imageToScheme(file, gridWidth, maxColors);
      setResult(data);
    } finally {
      setBusy(false);
    }
  };

  const mult = result ? multiplierForColors(result.colors.length) : null;

  return (
    <div className="fixed inset-0 z-50 bg-background overflow-y-auto">
      <div className="max-w-md mx-auto px-4 py-6 pb-10">
        <div className="flex items-center justify-between mb-6">
          <h3 className="font-display text-xl">Новая схема</h3>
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
