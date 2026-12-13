export type MatchStatus = 'ALL' | 'MATCHED' | 'MISMATCH' | 'MISSING';

export type RecordMatchStatus = Exclude<MatchStatus, 'ALL'>;

export interface ReconciliationFieldDiff {
  readonly field: string;
  readonly label: string;
  readonly sourceValue: string;
  readonly targetValue: string;
  readonly isDifferent: boolean;
}

export interface ReconciliationRecord {
  readonly id: string;
  readonly referenceCode: string;
  readonly entityName: string;
  readonly category: string;
  readonly currency: string;
  readonly sourceAmount: number | null;
  readonly targetAmount: number | null;
  readonly status: RecordMatchStatus;
  readonly updatedAt: string;
  readonly diffs: readonly ReconciliationFieldDiff[];
}

export interface ReconciliationFilterCriteria {
  readonly searchQuery: string;
  readonly status: MatchStatus;
  readonly minVariance: number;
}

export interface StatusOption {
  readonly value: MatchStatus;
  readonly label: string;
}

export const MATCH_STATUS_OPTIONS: readonly StatusOption[] = [
  { value: 'ALL', label: 'All' },
  { value: 'MATCHED', label: 'Matched' },
  { value: 'MISMATCH', label: 'Mismatch' },
  { value: 'MISSING', label: 'Missing' },
] as const;

/**
 * Computes the absolute monetary variance between source and target amounts,
 * rounded to 2 decimal places to avoid IEEE-754 floating-point drift.
 */
export function computeAbsoluteVariance(
  record: Pick<ReconciliationRecord, 'sourceAmount' | 'targetAmount'>
): number {
  const source = record.sourceAmount ?? 0;
  const target = record.targetAmount ?? 0;
  return Math.round(Math.abs(source - target) * 100) / 100;
}
