import { ABBREVIATIONS } from '../constants/abbreviations.ts';
import {
  ABBREVIATIONS_PATTERNS,
  NON_WORD_CHAR_PATTERN,
  NUM_WITH_COMMAS_REGEX,
  PUNCTUATION_PATTERN,
} from '../constants/regex.ts';

/**
 * Checks if a given token is a punctuation.
 *
 * @param {string} token - The token to check.
 * @return {boolean} True if the token is a punctuation, false otherwise.
 */
export const isPunctuation = (token?: string): boolean =>
  Boolean(token?.match(PUNCTUATION_PATTERN));

/** Normalize pasted line breaks and typographic punctuation to ASCII equivalents. */
export const normalizeEnglishInput = (text: string): string =>
  text
    .replace(/[\u2018\u2019\u02BC]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\s+/g, ' ')
    .trim();

/** split(/\s+/) : 1개 이상의 연속된 공백을 기준으로 분리 */
export const tokenizer = (text: string) => {
  return text.replace(NON_WORD_CHAR_PATTERN, ' $1 ').split(/\s+/).filter(Boolean);
};

/** Restore spacing around punctuation without changing the stored words. */
export const tokenJoiner = (tokens: string[]): string => {
  let sentence = '';
  let inQuotes = false;
  let attachNext = false;
  for (const [index, token] of tokens.entries()) {
    const quote = token === '"';
    const opening = quote ? !inQuotes : /^[([{“‘«$]$/.test(token);
    const closing = quote ? inQuotes : /^[.,!?:;%)\]}”’»]$/.test(token);
    const apostrophe = token === '’' && /^(?:s|t|d|ll|m|re|ve)$/i.test(tokens[index + 1]);
    if (sentence && !attachNext && !closing && token !== '-') sentence += ' ';
    sentence += token;
    attachNext = opening || apostrophe || token === '-';
    if (quote) inQuotes = !inQuotes;
  }
  return sentence;
};

/**
 * Replaces kebab-case with camelCase.
 *
 * @param {string} str - The kebab-case string to be converted.
 * @return {string} The camelCase string.
 */
export const kebabToCamel = (str: string): string => {
  /**
   * -([a-z]) : -로 시작하고 소문자로 끝나는 문자열
   * e.g. hello-world -> '-w' 매칭
   * 매칭된 문자열은 replacer 함수의 첫번째 인자로 전달됨
   * */
  return str.replace(/-([a-z])/g, (g) => g[1].toUpperCase());
};

/**
 * Replaces abbreviations in a sentence with their expanded forms.
 *
 * @param {string} sentence - The sentence to expand abbreviations in.
 * @return {string} The sentence with abbreviations expanded.
 */
export const expandAbbreviations = (sentence: string): string => {
  const question = sentence.trimEnd().endsWith('?');
  return sentence.replace(ABBREVIATIONS_PATTERNS, (match) => {
    const key = match.toLowerCase();
    // Expanding "Won't they" in place would put "not" before the subject.
    if (question && key.endsWith("n't")) return match;
    const expanded = ABBREVIATIONS[key];
    return /^[A-Z]/.test(match) ? expanded[0].toUpperCase() + expanded.slice(1) : expanded;
  });
};

/**
 * Removes comma as a thousand separator from a sentence.
 *
 * @param {string} sentence - The sentence with comma as a thousand separator.
 * @return {string} The sentence without a thousand separator.
 */
export const removeThousandSeparator = (sentence: string): string => {
  return sentence.replace(NUM_WITH_COMMAS_REGEX, (match) => match.replace(/,/g, ''));
};

/**
 * Adds a period when the sentence has no terminal punctuation.
 *
 * @param {string} sentence - The sentence to check.
 * @return {string} The sentence with a period at the end.
 */
export const ensurePeriod = (sentence: string): string => {
  return /[.!?]$/.test(sentence) ? sentence : `${sentence}.`;
};
