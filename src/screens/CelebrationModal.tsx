import { useEffect, useState } from 'react';
import { BadgeCheck, ShoppingBag, Snowflake, Sparkles } from 'lucide-react';
import type { CelebrationReward } from '@/lib/store';
import '@/components/celebration.css';

export interface CelebrationModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  heroName: string;
  heroTitle: string;
  heroImage: string;
  transitionLabel?: string;
  stars?: number;
  rewards: CelebrationReward[];
}

const sparkles = [
  { x: '8%', y: '16%', delay: '0s', size: 3 },
  { x: '17%', y: '34%', delay: '.7s', size: 2 },
  { x: '84%', y: '18%', delay: '.3s', size: 3 },
  { x: '91%', y: '43%', delay: '1.1s', size: 2 },
  { x: '7%', y: '61%', delay: '1.4s', size: 2 },
  { x: '94%', y: '68%', delay: '.5s', size: 3 },
  { x: '23%', y: '8%', delay: '1.7s', size: 2 },
  { x: '77%', y: '7%', delay: '.9s', size: 2 },
  { x: '12%', y: '82%', delay: '1.9s', size: 2 },
  { x: '89%', y: '86%', delay: '.2s', size: 2 },
] as const;

export function CelebrationModal({
  isOpen,
  onClose,
  title = 'ПОЗДРАВЛЯЕМ!',
  subtitle = 'Новая ступень открыта',
  heroName,
  heroTitle,
  heroImage,
  transitionLabel,
  stars = 5,
  rewards,
}: CelebrationModalProps) {
  const [imageSrc, setImageSrc] = useState(heroImage);
  useEffect(() => setImageSrc(heroImage), [heroImage]);
  if (!isOpen) return null;

  const shownStars = Math.max(0, Math.min(5, Math.floor(stars)));

  return (
    <div className="celebration-backdrop-enter fixed inset-0 z-50 flex items-start justify-center overflow-y-auto overscroll-y-contain bg-[#060c15]/90 text-[#eef6ff] backdrop-blur-md font-montserrat visual-safe-scroll">
      <div role="dialog" aria-modal="true" aria-labelledby="celebration-title" className="celebration-enter relative mx-auto flex min-h-dvh w-full max-w-[430px] flex-col bg-[#08111d] px-4 pb-[calc(env(safe-area-inset-bottom)+16px)] pt-[max(18px,env(safe-area-inset-top))] shadow-[0_0_70px_rgba(0,0,0,0.55)]">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_42%,rgba(25,72,112,0.28),transparent_55%),linear-gradient(180deg,#08111d_0%,#0b1a2b_54%,#08111d_100%)]" />
        <div className="celebration-rays pointer-events-none absolute left-1/2 top-[36%] h-[min(82vw,390px)] w-[min(82vw,390px)] -translate-x-1/2 -translate-y-1/2 rounded-full" />
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {sparkles.map((sparkle, index) => <span key={index} className="celebration-sparkle absolute rounded-full bg-sky-100 shadow-[0_0_9px_rgba(186,230,253,0.95)]" style={{ left: sparkle.x, top: sparkle.y, width: sparkle.size, height: sparkle.size, animationDelay: sparkle.delay }} />)}
        </div>

        <header className="relative z-10 shrink-0 pt-1 text-center">
          <h1 id="celebration-title" className="bg-gradient-to-b from-white via-[#d9f4ff] to-[#7dd3fc] bg-clip-text font-hero text-[clamp(30px,8vw,40px)] font-bold leading-none tracking-[0.045em] text-transparent drop-shadow-[0_0_18px_rgba(125,211,252,0.45)]">{title}</h1>
          <p className="mt-2 text-[13px] font-medium tracking-wide text-sky-100/85">{subtitle}</p>
        </header>

        <section className="relative z-10 flex min-h-0 flex-1 flex-col items-center justify-center py-1" aria-label={`${heroName}, ${heroTitle}`}>
          <div className="relative flex min-h-0 w-full flex-1 items-center justify-center">
            <div className="pointer-events-none absolute left-1/2 top-1/2 h-[min(78vw,360px)] w-[min(78vw,360px)] -translate-x-1/2 -translate-y-1/2 rounded-full bg-cyan-300/20 blur-[45px]" />
            <div className="relative h-full max-h-[min(42dvh,390px)] w-full max-w-[330px] overflow-hidden">
              <img
                src={imageSrc}
                onError={() => setImageSrc('/hero-fullbody.jpeg')}
                alt={`${heroName} · ${heroTitle}`}
                className="h-full w-full object-cover object-top drop-shadow-[0_0_24px_rgba(125,211,252,0.28)]"
              />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#08111d] via-[#08111d]/65 to-transparent" />
            </div>
          </div>
          <div className="relative z-10 -mt-6 flex shrink-0 flex-col items-center gap-1.5">
            <div className="flex items-center gap-1 text-[25px] leading-none text-amber-300 drop-shadow-[0_0_10px_rgba(251,191,36,0.75)]" aria-label={`${shownStars} звёзд`}>
              {Array.from({ length: shownStars }, (_, index) => <span key={index}>★</span>)}
            </div>
            {transitionLabel && <span className="rounded-full border border-sky-200/45 bg-gradient-to-b from-slate-600/75 to-slate-900/90 px-4 py-1 text-[12px] font-semibold tracking-[0.12em] text-sky-50 shadow-[0_0_14px_rgba(125,211,252,0.24),inset_0_1px_0_rgba(255,255,255,0.3)] backdrop-blur-md">{transitionLabel}</span>}
          </div>
        </section>

        <section className="relative z-10 mb-3 max-h-[30dvh] shrink-0 overflow-y-auto rounded-2xl border border-sky-200/25 bg-gradient-to-b from-[#172536]/90 to-[#101b29]/95 p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_10px_28px_rgba(0,0,0,0.5),0_0_18px_rgba(125,211,252,0.12)] backdrop-blur-md">
          <h2 className="mb-2.5 border-b border-white/10 pb-2 font-hero text-[22px] font-semibold leading-tight text-white">{heroName} · {heroTitle}</h2>
          <ul className="space-y-2.5">
            {rewards.map((reward) => <li key={reward.id} className="flex min-h-9 items-center gap-3 text-[12px] font-medium leading-snug text-sky-100/95">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-sky-200/20 bg-sky-300/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]">
                {reward.icon ? <img src={reward.icon} alt="" className="h-7 w-7 object-contain" /> : reward.id.includes('bonus') ? <BadgeCheck className="h-5 w-5 text-cyan-100 drop-shadow-[0_0_7px_rgba(125,211,252,0.8)]" /> : reward.id.includes('market') ? <ShoppingBag className="h-[18px] w-[18px] text-sky-100" /> : <Sparkles className="h-[18px] w-[18px] text-cyan-100" />}
              </span>
              <span>{reward.text}</span>
            </li>)}
          </ul>
        </section>

        <button type="button" onClick={onClose} className="relative z-10 flex h-[52px] w-full shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[#dcf8ff]/90 bg-gradient-to-b from-[#c4f4ff] via-[#85dcf7] to-[#5cbce3] text-[16px] font-extrabold tracking-[0.12em] text-[#0c2740] shadow-[0_0_26px_rgba(125,211,252,0.55),inset_0_2px_4px_rgba(255,255,255,0.9),inset_0_-2px_6px_rgba(14,116,144,0.35)] transition active:scale-[0.98]">
          <Snowflake className="absolute left-3 h-5 w-5 text-white/65" />
          ПРОДОЛЖИТЬ
          <Snowflake className="absolute right-3 h-5 w-5 text-white/65" />
        </button>
      </div>
    </div>
  );
}

export default CelebrationModal;
