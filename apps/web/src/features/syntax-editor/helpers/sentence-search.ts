import { tokenJoiner } from '../../../base/utils/string.ts';
import type { TAnalysis } from '../types/analysis';

export interface IndexedAnalysis {
  analysis: TAnalysis;
  originalIndex: number;
}

export function normalizeSentenceSearchQuery(query: string): string {
  return query.trim().toLowerCase();
}

export function filterAnalysesByQuery(
  analyses: readonly TAnalysis[],
  query: string,
): IndexedAnalysis[] {
  const normalizedQuery = normalizeSentenceSearchQuery(query);
  const indexed = analyses.map((analysis, originalIndex) => ({ analysis, originalIndex }));
  if (!normalizedQuery) return indexed;
  return indexed.filter(({ analysis }) =>
    tokenJoiner(analysis.sentence).toLowerCase().includes(normalizedQuery),
  );
}
