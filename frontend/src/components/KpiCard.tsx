import type { ReactNode } from 'react';

interface KpiCardProps {
  label: string;
  value: string;
  deltaText: string;
  deltaSub: string;
  tone?: 'positive' | 'negative' | 'neutral';
  icon: ReactNode;
  sparkPath?: string;
}

export function KpiCard({
  label,
  value,
  deltaText,
  deltaSub,
  tone = 'positive',
  icon,
  sparkPath = 'M0 28 C18 26, 30 16, 48 18 C64 20, 76 10, 96 6 L96 34 L0 34 Z',
}: KpiCardProps) {
  const pillStyle =
    tone === 'negative'
      ? 'bg-[#FBEAE6] text-[#B33D24]'
      : tone === 'neutral'
        ? 'bg-[#EFF2EC] text-[#35523D]'
        : 'bg-[#E7F3EA] text-[#1B5E37]';

  const sparkFill =
    tone === 'negative' ? '#C84B31' : tone === 'neutral' ? '#6D8572' : '#2D6A44';

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#E2E6DC] bg-white px-4 py-4 shadow-[0_1px_2px_rgba(23,59,39,0.03)] transition-all duration-200 hover:border-[#C9D2C0] hover:shadow-[0_6px_18px_rgba(23,59,39,0.06)]">
      {/* Delicate organic area sparkline in background */}
      <svg
        viewBox="0 0 96 34"
        preserveAspectRatio="none"
        className="pointer-events-none absolute bottom-0 right-0 h-11 w-28 opacity-[0.09]"
        aria-hidden="true"
      >
        <path d={sparkPath} fill={sparkFill} />
      </svg>

      <div className="relative z-10 flex items-start gap-3">
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E7EBE0] bg-[#F6F8F3] text-[#284D37]">
          {icon}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12px] font-medium text-[#617165]">{label}</p>
          <p className="mt-0.5 text-[22px] font-semibold tracking-tight text-[#14271C] tabular-nums leading-tight">
            {value}
          </p>
        </div>
      </div>

      <div className="relative z-10 mt-3 flex items-center gap-2 text-[11.5px]">
        <span className={`inline-flex items-center rounded-md px-1.5 py-0.5 font-semibold tabular-nums ${pillStyle}`}>
          {deltaText}
        </span>
        <span className="truncate text-[#6B7A6E]">{deltaSub}</span>
      </div>
    </div>
  );
}
