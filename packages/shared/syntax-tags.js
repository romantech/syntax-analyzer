const redundantWith = new Map([
  ['direct object', ['object']],
  ['complement', ['subject complement', 'object complement', 'locative complement']],
  ['adjectival clause', ['relative clause']],
  ['dependent clause', ['relative clause', 'adjectival clause', 'noun clause', 'adverbial clause']],
  ['parallel clause', ['coordinating clause']],
  ['adverbial', ['locative complement']],
  ['adverbial phrase', ['locative complement']],
  ['participle', ['past participle']],
]);

/**
 * @typedef {{ begin: number, end: number, constituents: { label: string }[] }} TaggedRange
 * @param {TaggedRange & { children: TaggedRange[] }} clause
 * @param {readonly string[]} sentence
 */
export function needsRelativePronoun(clause, sentence) {
  const first = clause.children[0];
  return (
    first?.begin === clause.begin &&
    first.end === clause.begin + 1 &&
    clause.constituents.some(({ label }) => label === 'relative clause') &&
    /^(that|which|who|whom)$/i.test(sentence[clause.begin]) &&
    first.constituents.length === 1 &&
    ['subject', 'object', 'prepositional object'].includes(first.constituents[0].label)
  );
}

/** @param {string} token */
export const isPunctuationToken = (token) => /^[\p{P}\s]+$/u.test(token);

/**
 * @template {{ label: string }} T
 * @param {T[]} tags
 * @param {readonly string[]} sentence
 * @param {number} begin
 * @param {number} end
 */
export function filterRedundantSyntaxTags(tags, sentence, begin, end) {
  const labels = new Set(tags.map(({ label }) => label));
  /** @type {Set<string>} */
  const seen = new Set();

  return tags.filter(({ label }) => {
    if (seen.has(label)) return false;
    seen.add(label);
    if (redundantWith.get(label)?.some((other) => labels.has(other))) return false;
    if (label === 'noun phrase' && end - begin === 1) return false;
    if (label === 'prepositional phrase' && end - begin === 1 && labels.has('preposition'))
      return false;
    if (label === 'adjectival phrase' && end - begin === 1 && labels.has('comparative adjective'))
      return false;
    if (
      label === 'independent clause' &&
      sentence.slice(0, begin).every(isPunctuationToken) &&
      sentence.slice(end).every(isPunctuationToken)
    ) {
      return false;
    }
    return true;
  });
}
