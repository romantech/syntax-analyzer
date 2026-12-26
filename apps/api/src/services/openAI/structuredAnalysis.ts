import { randomUUID } from 'node:crypto';
import { HumanMessage, SystemMessage } from '@langchain/core/messages';
import { toJsonSchema } from '@langchain/core/utils/json_schema';
import {
  ContentFilterFinishReasonError,
  LengthFinishReasonError,
} from 'openai/core/error';
import { SYNTAX_CONSTITUENTS } from 'syntax-analyzer-shared/syntax-constituents.js';
import { isPunctuationToken } from 'syntax-analyzer-shared/syntax-tags.js';
import { z } from 'zod';
import { throwCustomError } from '@/utils/customError';
import { buildAnalysisSegmentTree } from './analysisSegmentTree';
import type { CreateChatModel } from './openAIUtils';

const analysisSpansSchema = z.object({
  spans: z.array(
    z.object({
      begin: z.number().int().nonnegative(),
      end: z.number().int().positive(),
      tags: z
        .array(z.enum(SYNTAX_CONSTITUENTS.map(({ label }) => label)))
        .min(1),
    }),
  ),
});
const outputSchema = toJsonSchema(analysisSpansSchema);

const syntaxTagInstructions = `Analyze every sentence in the input, including embedded clauses and nonfinite phrases. Keep one continuous token index across sentence boundaries. Count punctuation but exclude it from constituent boundaries.

Nouns and clauses
- Check each finite clause for its own overt "subject", even a single noun, name or pronoun. In "Rain fell . We left ." tag "Rain" [0, 1) and "We" [3, 4) as "subject". On a single token omit only the "noun phrase" label, never its role. Do not invent a subject for an imperative or repeat a shared subject.
- Tag a multiword nominal subject as both "subject" and "noun phrase" over its full span, including determiners and attached modifiers. In "The volunteers will pack lunches", tag "The volunteers" [0, 2) with both and "The" [0, 1) as "determiner". Do not repeat "subject" on the head.
- Tag articles and other determiners (my, some, which, that) on their own tokens only when used as determiners. In "She said that he left", tag "that" as "conjunction" inside the "noun clause" and "object" covering "that he left".
- Give a relative pronoun (that, which, who, whom) both "relative pronoun" and its role inside the "relative clause". In "Leo has noticed a sign that points to the station", keep "a sign that points to the station" as "object" and "noun phrase", "that points to the station" as "relative clause" and "that" as "subject" and "relative pronoun". In "a sign that Leo noticed", "that" is "object" and "relative pronoun", and "Leo" is "subject". Exclude conjunctions and determiners ("that sign").
- Use the most specific clause label. Prefer "relative clause" over "adjectival clause" or "dependent clause", and "coordinating clause" over "parallel clause". Omit "independent clause" for the whole sentence. In "Because the trail was steep, Maya chose the slower route", separate the fronted "adverbial clause" from the "independent clause" at the comma.
- Reserve "coordinating clause" for coordinated clauses. When "and" or "or" joins words or phrases, tag the conjunction itself as "conjunction" and keep the shared grammatical role over the full coordination. In "A point of view is someone's attitude or way of seeing things", tag "is" [4, 5) as "verb", "or" [7, 8) as "conjunction" and [5, 12) as "subject complement" and "noun phrase".
- Use "object" for a sole object and "indirect object" and "direct object" for a double-object construction. In "I gave a book to Mina", "a book" is the object. Recipient and addressee phrases such as "to Mina" or "to staff" in "She said to staff that ..." are "prepositional phrase", never "indirect object".

Verbs and complements
- Tag each auxiliary by function: "modal verb", "perfect auxiliary" (HAVE), "progressive auxiliary" or "passive auxiliary" (BE), "do-support auxiliary" (DO in questions, negatives or emphasis). Tag lexical and linking verbs, including BE, DO and HAVE, as "verb". Do not supply an elided verb.
- Tag the overt main verb separately and the contiguous verb group as "verb". In "would worry", tag "would" as "modal verb" and both "worry" and "would worry" as "verb". Never extend "verb" or "verb phrase" across an inverted subject. In "Could she have stayed?", keep "Could", "she" and "have stayed" separate.
- Give a lexical past participle in a perfect or verbal passive both "verb" and "past participle", even after an intervening adverb or inverted subject. Omit generic "participle". Examples: "finished" in "has finished", "invited" in "was invited by Kim". Exclude simple past ("She finished"), progressive main verbs ("has been studying") and purely adjectival uses.
- Preserve contractions as supplied. Resolve 's (possession, is, has) and 'd (had, would) from context. When roles share a token, combine them: "She'd" in "She'd already left" takes "subject" and "perfect auxiliary", but in "She'd like tea" it takes "subject" and "modal verb". Keep a fused subject outside larger verb spans. Tag "Can't" in "Can't we go?" as "modal verb".
- Use "subject complement" or "object complement" instead of "complement". In "They made him happy", "him" is "object" and "happy" is "object complement". In "was steep", "was" is "verb", "steep" is "subject complement" and the contiguous predicate is "verb phrase" only.
- Include selected prepositions in a predicative adjective's full "subject complement" and "adjectival phrase". In "She is capable of solving the problem", tag "capable" as "adjective", "of solving the problem" as "prepositional phrase", "of" as "preposition", "solving the problem" as "prepositional object" and "gerund phrase", and "the problem" as "object" and "noun phrase".
- In "I know what she is afraid of", tag "what she is afraid of" as "object" and "noun clause", "afraid of" as "subject complement" and "adjectival phrase", "afraid" as "adjective" and stranded "of" only as "preposition". Give "what" both "interrogative pronoun" and "prepositional object". Never span the gap.
- Use "comparative adjective" on "slower" in "the slower route" and all of "more dangerous" or "less steep", including in subject complements. Keep the enclosing roles. Exclude comparative adverbs ("runs faster"), ordinary adjectives and superlatives.
- Tag "to" plus its adjacent base verb as "to-infinitive", never "to" alone. When a verb like "want" takes an infinitive as its object, tag the entire infinitive including its complements as "object" and "infinitive phrase". In "I do not want to know what that character is capable of !", use [4, 12) for both, [4, 6) for "to know" and [6, 12) for the embedded "object" and "noun clause". A purpose infinitive ("to catch the bus" in "She left to catch the bus") takes "adverbial" and "infinitive phrase".
- Distinguish a change of state ("get divorced": linking "get" plus "divorced" as "subject complement" and "adjective") from an event passive ("get arrested by police": "arrested" as "verb" and "past participle"). In "to get divorced" nest "to get" and "divorced" inside the "infinitive phrase", without a crossing "get divorced" span.
- Keep a phrasal verb and its adjacent particle together as "verb" without a separate role for the particle. In "to split up", tag the full "infinitive phrase" and nest "split up" as "verb". Omit the crossing "to split" span.

Modifiers and prepositional phrases
- Tag optional clause-level time, place, manner, reason and purpose modifiers as "adverbial" alongside their form, e.g. "outside the store" in "Shoppers waited outside the store" also takes "prepositional phrase". Required locations or directions ("on the table" in "She put the book on the table") take "locative complement" and their form without "adverbial".
- For clause-level modifiers with before, after or without followed by an -ing verb with an understood subject, tag the whole modifier as "adverbial" and "prepositional phrase". In "after locking the door", tag "after" as "preposition", "locking the door" as "prepositional object" and "gerund phrase", and "locking" as "gerund". Before a finite clause ("after she locked the door"), use "conjunction" and "adverbial clause" instead.
- For while or when followed by an -ing verb with an understood subject, tag the whole reduced clause as "adverbial" and "adverbial clause". In "when locking the door", tag "when" as "conjunction", "locking the door" as "participle phrase" and "locking" as "participle". Never use gerund or prepositional object tags for this reduced predicate. In "while waiting", tag "waiting" as "participle" alone. Keep the verb's own objects in both constructions.
- Tag the preposition and its complement together as "prepositional phrase". Tag only the full complement as "prepositional object". For multiword noun complements add "noun phrase" on exactly the same span, including all determiners, modifiers and the head noun. In "Under the rug ,", use [0, 3) for the phrase and [1, 3) for both complement tags. Never duplicate the role on a shorter span.
- In "a sign that points to the station", "to the station" identifies the target of "points". Keep it inside the relative clause as "prepositional phrase" alone, with "the station" as "noun phrase" and "prepositional object". Do not infer a place adverbial or a required location from "to" alone.
- Nest a clear noun modifier inside the full noun phrase ("Which label on the tin" as subject). If noun and clause attachment are both plausible, tag the phrase and its object separately without "adverbial" or a wrapper implying attachment. In "Which tiny label do shoppers often overlook on tea tins?", keep "Which tiny label" as "object" and "noun phrase", "do" as "do-support auxiliary", "shoppers" as "subject", "often" as "adverbial" and "adverb", "overlook" as "verb" and "on tea tins" as "prepositional phrase" alone.
- In idiomatic "opened the door to more options" and "paved the way for change", keep "the door" or "the way" as "object" and "noun phrase", followed by a separate selected "prepositional phrase" without "adverbial". In literal "opened the door to the basement", include "to the basement" in the object when it identifies the door.
- Distinguish a phrase selected by an idiom ("play a part in the outcome": "a part" as "object" and "noun phrase", separate "in the outcome" as "prepositional phrase" only) from a noun's own complement ("have an influence on prices": "an influence on prices" as "object" and "noun phrase" containing "on prices"). Include any infinitive modifying the prepositional object in its full span.
- Resolve successive phrases by meaning. Extend each enclosing noun phrase, prepositional object and prepositional phrase through its nested modifiers. In "to the prospect of a wider selection of products from local farms", all four phrases end at "farms". Keep modifiers of the same noun as siblings ("from Paris" and "to Rome" in "the route from Paris to Rome").`;

const invalidOutput = () =>
  throwCustomError('Invalid sentence analysis.', 502, 'invalid-model-output');

type AnalysisSegment = NonNullable<ReturnType<typeof buildAnalysisSegmentTree>>;
type TagLabel = (typeof SYNTAX_CONSTITUENTS)[number]['label'];

const terminalMark = /^[.!?]$/u;
const adjectiveTags = new Set<TagLabel>(['adjective', 'comparative adjective']);
const nonNominalTailTags = new Set<TagLabel>([
  'prepositional phrase',
  'infinitive phrase',
  'participle phrase',
  'gerund phrase',
  'verb phrase',
  'subject complement',
  'object complement',
]);

const hasSegmentTag = (segment: AnalysisSegment, label: TagLabel) =>
  segment.constituents.some((constituent) => constituent.label === label);

const endsWithAdjective = (segment: AnalysisSegment): boolean => {
  if (
    segment.constituents.some(
      ({ label, type }) => type === 'clause' || nonNominalTailTags.has(label),
    )
  ) {
    return false;
  }
  if (segment.constituents.some(({ label }) => adjectiveTags.has(label))) {
    return true;
  }
  const last = segment.children.at(-1);
  if (hasSegmentTag(segment, 'adjectival phrase')) {
    return (
      !last ||
      (!last.constituents.length && !last.children.length) ||
      endsWithAdjective(last)
    );
  }
  return last !== undefined && endsWithAdjective(last);
};

// A prepositional object ending at an adjective before unmarked words and
// punctuation may have dropped its head noun, or left a trailing modifier
// untagged. Recheck rather than extending across a separate adverbial.
const unmarkedPrepositionalHeads = (
  sentence: string[],
  root: AnalysisSegment,
) => {
  const tagged: AnalysisSegment[] = [];
  const collectTagged = (segment: AnalysisSegment) => {
    if (segment.constituents.length) tagged.push(segment);
    for (const child of segment.children) collectTagged(child);
  };
  collectTagged(root);

  const heads = new Set<number>();
  for (const phrase of tagged) {
    if (!hasSegmentTag(phrase, 'prepositional phrase')) continue;
    const object = phrase.children.findLast(
      (child) => child.constituents.length > 0,
    );
    if (
      !object ||
      object.begin <= phrase.begin ||
      (!hasSegmentTag(object, 'prepositional object') &&
        !hasSegmentTag(object, 'noun phrase') &&
        object.end !== phrase.end) ||
      !endsWithAdjective(object)
    ) {
      continue;
    }

    let end = object.end;
    while (end < sentence.length && !isPunctuationToken(sentence[end])) {
      const marked = tagged.some(
        (segment) =>
          segment.begin >= object.end &&
          segment.begin <= end &&
          end < segment.end,
      );
      if (marked) break;
      end++;
    }
    if (
      end > object.end &&
      (end <= phrase.end ||
        (end < sentence.length && isPunctuationToken(sentence[end])))
    ) {
      for (let index = object.end; index < end; index++) heads.add(index);
    }
  }
  return [...heads].toSorted((a, b) => a - b);
};

// An unmarked word before a verb could also introduce an imperative or
// inversion. Ask for a second reading rather than guessing its role.
const unmarkedOpenings = (
  sentence: string[],
  spans: z.infer<typeof analysisSpansSchema>['spans'],
) => {
  const openings: number[] = [];
  for (const [index, token] of sentence.entries()) {
    if (index && !terminalMark.test(sentence[index - 1])) continue;
    if (!/^\p{L}+$/u.test(token)) continue;
    const beforeVerb = spans.some(
      ({ begin, tags }) => begin === index + 1 && tags.includes('verb'),
    );
    if (!beforeVerb) continue;
    const marked = spans.some(({ begin, end, tags }) => {
      if (begin > index || end <= index) return false;
      return tags.some(
        (tag) =>
          tag !== 'independent clause' &&
          !(tag === 'noun phrase' && end - begin === 1),
      );
    });
    if (!marked) openings.push(index);
  }
  return openings;
};

export const generateStructuredAnalysis = async (
  createModel: CreateChatModel,
  model: string,
  sentence: string[],
  { initial, retryInstruction }: { initial: string; retryInstruction: string },
  signal: AbortSignal,
) => {
  signal.throwIfAborted();
  const llm = createModel({
    model,
    reasoning: { effort: 'low' },
    useResponsesApi: false,
  });

  const tokens = new HumanMessage(JSON.stringify(sentence));
  const marks = sentence.flatMap((token, i) =>
    terminalMark.test(token) ? [i] : [],
  );
  const instructions =
    marks.length > 1
      ? `${syntaxTagInstructions}\nThe zero-based indices of . ! ? tokens are ${marks.join(', ')}. Count each one when locating the next subject. Never include them in a subject.`
      : syntaxTagInstructions;
  const retryPrompt = `${initial}\n${retryInstruction}`;
  let rootSegment: ReturnType<typeof buildAnalysisSegmentTree> = null;
  let recheck = '';
  for (const prompt of [initial, retryPrompt]) {
    signal.throwIfAborted();
    const response = await llm
      .invoke(
        [new SystemMessage(`${prompt}\n\n${instructions}${recheck}`), tokens],
        {
          signal,
          response_format: {
            type: 'json_schema',
            json_schema: {
              name: 'syntax_analysis',
              schema: outputSchema,
              strict: true,
            },
          },
        },
      )
      .catch((error: unknown) => {
        if (
          error instanceof LengthFinishReasonError ||
          error instanceof ContentFilterFinishReasonError
        ) {
          return null;
        }
        throw error;
      });
    signal.throwIfAborted();
    // Invalid output ends the attempt. Only an optional recheck has a usable tree to keep.
    if (response?.response_metadata.finish_reason !== 'stop') break;

    let payload: unknown;
    try {
      payload = JSON.parse(response.text);
    } catch {
      break;
    }
    const parsed = analysisSpansSchema.safeParse(payload);
    if (!parsed.success) break;
    const { spans } = parsed.data;
    const candidate = buildAnalysisSegmentTree(sentence, spans);
    if (!candidate) continue;
    rootSegment = candidate;
    if (prompt === retryPrompt) break;
    const openings = unmarkedOpenings(sentence, spans);
    const prepositionalHeads = unmarkedPrepositionalHeads(sentence, candidate);
    const rechecks = [
      ...(openings.length
        ? [
            `Check whether the unmarked words at token indices ${openings.join(', ')} are subjects. Tag each overt subject, but do not invent one.`,
          ]
        : []),
      ...(prepositionalHeads.length
        ? [
            `Check whether the unmarked words at token indices ${prepositionalHeads.join(', ')} are head nouns of the preceding prepositional objects. Include a head noun in the "prepositional object" ("noun phrase"), its "prepositional phrase" and any enclosing phrase, excluding punctuation, or tag it separately if it is an independent constituent such as an adverbial.`,
          ]
        : []),
    ];
    if (!rechecks.length) break;
    recheck = `\n${rechecks.join('\n')}`;
  }
  if (!rootSegment) return invalidOutput();
  return {
    id: randomUUID(),
    source: 'user',
    createdAt: new Date().toISOString(),
    isAnalyzedByGPT: true,
    sentence,
    rootSegment,
  } as const;
};
