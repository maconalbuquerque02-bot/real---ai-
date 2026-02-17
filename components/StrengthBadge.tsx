import { StrengthLabel } from '@/types';

const styles: Record<StrengthLabel, string> = {
  strong: 'bg-emerald-100 text-emerald-700',
  good: 'bg-cyan-100 text-cyan-700',
  weak: 'bg-amber-100 text-amber-700'
};

const labels: Record<StrengthLabel, string> = {
  strong: '🔥 Strong',
  good: '👍 Good',
  weak: '⚠️ Weak'
};

export function StrengthBadge({ value }: { value: StrengthLabel }) {
  return <span className={`rounded-full px-3 py-1 text-xs font-semibold ${styles[value]}`}>{labels[value]}</span>;
}
