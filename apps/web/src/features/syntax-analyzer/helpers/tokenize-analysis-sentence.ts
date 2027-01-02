import {
  ensurePeriod,
  expandAbbreviations,
  normalizeEnglishInput,
  removeThousandSeparator,
  tokenizer,
} from '@/base/utils/string';

export function tokenizeAnalysisSentence(sentence: string) {
  return tokenizer(
    removeThousandSeparator(expandAbbreviations(ensurePeriod(normalizeEnglishInput(sentence)))),
  );
}
