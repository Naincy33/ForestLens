import type { RiskTier } from '../types/forestlens';

const TIER_STYLES: Record<RiskTier, string> = {
  'Very High': 'bg-[#FBEAE6] text-[#A93720] border-[#F0C4BA]',
  High: 'bg-[#FDF1DE] text-[#9E6514] border-[#EED3A5]',
  Medium: 'bg-[#F3F5EC] text-[#536647] border-[#D9DFCB]',
  Low: 'bg-[#E9F2EC] text-[#1D5435] border-[#C5DEC9]',
};

export function RiskBadge({
  tier,
  size = 'sm',
}: {
  tier: RiskTier;
  size?: 'xs' | 'sm';
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border font-medium whitespace-nowrap ${
        TIER_STYLES[tier]
      } ${size === 'xs' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-0.5 text-xs'}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          tier === 'Very High'
            ? 'bg-[#C84B31]'
            : tier === 'High'
              ? 'bg-[#C28426]'
              : tier === 'Medium'
                ? 'bg-[#6F875E]'
                : 'bg-[#2A6F46]'
        }`}
      />
      {tier}
    </span>
  );
}
