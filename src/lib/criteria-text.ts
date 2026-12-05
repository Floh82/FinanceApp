import { fmtNumber } from '@/lib/format';
import type { FilterCriteria } from '@/lib/valuation';

export function describeCriteria(c: FilterCriteria): string[] {
  const t: string[] = [];
  if (c.peMax !== null) t.push(`KGV ≤ ${fmtNumber(c.peMax, 0)}`);
  if (c.forwardPeMax !== null) t.push(`Fwd-KGV ≤ ${fmtNumber(c.forwardPeMax, 0)}`);
  if (c.pbMax !== null) t.push(`KBV ≤ ${fmtNumber(c.pbMax, 1)}`);
  if (c.pegMax !== null) t.push(`PEG ≤ ${fmtNumber(c.pegMax, 1)}`);
  if (c.dividendMin !== null) t.push(`Div. ≥ ${fmtNumber(c.dividendMin, 1)} %`);
  if (c.grahamUpsideMin !== null) t.push(`Graham ≥ ${fmtNumber(c.grahamUpsideMin, 0)} %`);
  if (c.belowHighMin !== null) t.push(`≥ ${fmtNumber(c.belowHighMin, 0)} % unter Hoch`);
  if (c.marketCapMinBn !== null) t.push(`Börsenwert ≥ ${fmtNumber(c.marketCapMinBn, 0)} Mrd.`);
  if (c.scoreMin !== null) t.push(`Score ≥ ${fmtNumber(c.scoreMin, 0)}`);
  if (c.profitableOnly) t.push('Profitabel');
  if (c.aboveSma200) t.push('Über 200-Tage-Linie');
  return t;
}
