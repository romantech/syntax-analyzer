import { randomInt, randomUUID } from 'node:crypto';
import { HumanMessage, SystemMessage } from '@langchain/core/messages';
import { toJsonSchema } from '@langchain/core/utils/json_schema';
import {
  ContentFilterFinishReasonError,
  LengthFinishReasonError,
} from 'openai/core/error';
import { SYNTAX_CONSTITUENTS } from 'syntax-analyzer-shared/syntax-constituents.js';
import {
  filterRedundantSyntaxTags,
  isPunctuationToken,
} from 'syntax-analyzer-shared/syntax-tags.js';
import { z } from 'zod';
import { throwCustomError } from '@/utils/customError';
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

type Spans = z.infer<typeof analysisSpansSchema>['spans'];
type CatalogEntry = (typeof SYNTAX_CONSTITUENTS)[number];
type Constituent = Omit<CatalogEntry, 'type'> & {
  id: number;
  type: CatalogEntry['type'] | 'token-group';
};
type Segment = {
  id: number;
  begin: number;
  end: number;
  constituents: Constituent[];
  children: Segment[];
};

const catalog = new Map(
  SYNTAX_CONSTITUENTS.map((entry) => [entry.label, entry]),
);
const auxiliaryTags = new Set<CatalogEntry['label']>([
  'modal verb',
  'perfect auxiliary',
  'progressive auxiliary',
  'passive auxiliary',
  'do-support auxiliary',
]);
const isVerbGroupTag = ({ label }: Constituent) =>
  label === 'verb' || label === 'verb phrase';
const syntaxTagInstructions = `Use these tag rules when they differ from earlier directions:
- Tag the sole object of a verb as "object". For a double-object construction, use "indirect object" and "direct object" on their respective spans. In "I gave a book to Mina", use "object" for "a book", "prepositional phrase" for "to Mina", and "prepositional object" for "Mina".
- Include prepositional phrases that identify a recipient or addressee. In "She said to staff that the plan had changed", tag "to staff" as "prepositional phrase" and "staff" as "prepositional object". Do not tag "to staff" as an "indirect object".
- When a preposition takes a multiword noun phrase, give the entire complement both "noun phrase" and "prepositional object" on the exact same span. Include its determiners and all modifiers, including any trailing phrase or clause that modifies the noun. Leave sentence-ending punctuation out of these spans and the enclosing prepositional phrase. For the tokens ["Under", "the", "rug", ","], the prepositional phrase is [0, 3) and both complement tags cover [1, 3). Both tags also cover "plain sight" in "in plain sight". In "against a shorter commute", tag the whole expression as "prepositional phrase" and "a shorter commute" as both "noun phrase" and "prepositional object". In "a typo on the meeting agenda", "on the meeting agenda" modifies "typo" inside the larger noun phrase, and both complement tags cover "the meeting agenda", including "the". In "by the door of the old house", the object of "by" is "the door of the old house" and the object of "of" is "the old house". Give each its own pair of tags. Do not tag a shorter piece of the same complement as another "prepositional object". For a single noun or pronoun, tag that token as "prepositional object".
- Tag "that" introducing a content clause as "conjunction" on its own token. Include it in the span tagged "noun clause", as in "She said [that he left]". This rule applies to clause introducers; a demonstrative in "that book" is part of the noun phrase.
- Use "subject complement" for a complement that describes or identifies the subject, and "object complement" for one that describes or identifies the object. In "They made him happy", "him" is an "object" and "happy" is an "object complement". Do not also tag either kind of complement as "complement".
- Use a single specific clause label on a span. Prefer "relative clause" to "adjectival clause" and "dependent clause" for a relative clause. Use "coordinating clause" for coordinated clauses and omit "parallel clause". Omit "noun phrase" on a single token and "independent clause" on a span that covers the whole sentence.
- Tag optional clause-level modifiers of time, place, manner, reason, or purpose as "adverbial", and add their form on the same span. In "Shoppers waited outside the store", give "outside the store" both "adverbial" and "prepositional phrase". In "She left to catch the bus", tag "to catch the bus" as "adverbial" and "infinitive phrase"; an infinitive selected by a verb, as in "She wants to leave", is not a purpose modifier.
- Nest a clear noun-modifying prepositional phrase inside the full contiguous noun phrase. In "Which label on the tin is missing?", give all of "Which label on the tin" the "subject" and "noun phrase" tags, nest "on the tin" as "prepositional phrase" alone, and tag "the tin" as "noun phrase" and "prepositional object". If noun and clause attachment are both plausible in context, leave the attachment unresolved: tag the prepositional phrase and its object on their own ranges, without "adverbial" or an enclosing span that implies either attachment. Never join a fronted noun phrase and a trailing prepositional phrase across the intervening clause. In "Which tiny label do shoppers often overlook on tea tins?", keep "Which tiny label" as "object" and "noun phrase", "do" as "do-support auxiliary", "shoppers" as "subject", "often" as "adverbial" and "adverb", "overlook" as "verb", "on tea tins" as "prepositional phrase" alone, and "tea tins" as "noun phrase" and "prepositional object".
- Use "locative complement" for a place or direction required by the verb in that construction, as in "on the table" in "She put the book on the table". Also tag its form and any nested prepositional object. Do not add "adverbial" to that complement.
- Tag modal auxiliaries as "modal verb", auxiliary HAVE forming the perfect as "perfect auxiliary", BE forming the progressive as "progressive auxiliary", BE forming the passive as "passive auxiliary", and auxiliary DO in questions, negation, or emphasis as "do-support auxiliary". Each auxiliary gets its own tag.
- In a verb group with auxiliaries, always tag the overt main verb separately as "verb". Also tag the whole group as "verb" when it can be covered by a contiguous span without crossing other constituents. In "would worry", tag "would worry" as "verb", "would" as "modal verb", and "worry" as "verb". Use "verb" for lexical and copular uses of BE, DO, and HAVE. Do not create a main-verb tag for a verb omitted by ellipsis.
- Tag a linking verb as "verb" on its own token and put "subject complement" on the full complement. When the linking verb and complement form a contiguous predicate, tag it "verb phrase" only; the "verb" span excludes the complement. In "Because the trail was steep, Maya chose the slower route", tag "was steep" as "verb phrase", "was" as "verb", and "steep" as "subject complement". Keep the fronted "adverbial clause" separate from the following "independent clause", excluding the separating comma and sentence-ending punctuation.
- When a predicative adjective takes a prepositional phrase, give the entire adjective-headed complement both "subject complement" and "adjectival phrase". Tag the adjective head as "adjective" (or "comparative adjective" for a comparative form) and nest the prepositional phrase inside it. In ["She", "is", "capable", "of", "solving", "the", "problem", "."], tag "capable of solving the problem" [2, 7) as "subject complement" and "adjectival phrase", "capable" [2, 3) as "adjective", "of solving the problem" [3, 7) as "prepositional phrase", "of" [3, 4) as "preposition", and "solving the problem" [4, 7) as "prepositional object" and "gerund phrase". The adjective phrase, prepositional phrase, and gerund phrase all end before the period. Keep "the problem" [5, 7) as "object" and "noun phrase" inside the gerund phrase.
- If a predicative adjective has a stranded preposition immediately after it, include that preposition in both the "subject complement" and "adjectival phrase" spans. Tag the preposition itself only as "preposition". Give its fronted standalone wh-pronoun both "interrogative pronoun" and "prepositional object". Do not join the preposition and the pronoun across intervening words. In ["I", "know", "what", "she", "is", "afraid", "of", "."], tag "what she is afraid of" [2, 7) as "object" and "noun clause", "what" [2, 3) as "interrogative pronoun" and "prepositional object", "afraid of" [5, 7) as "subject complement" and "adjectival phrase", "afraid" [5, 6) as "adjective", and "of" [6, 7) as "preposition". All spans exclude the period.
- Give a selected to-infinitival complement of a verb such as "want" both "object" and "infinitive phrase" on the full span, including any objects or other complements of the infinitive. Use "to-infinitive" on the contiguous "to" plus base verb alone. In ["I", "do", "not", "want", "to", "know", "what", "that", "character", "is", "capable", "of", "!"], tag "to know what that character is capable of" [4, 12) as "object" and "infinitive phrase", "to know" [4, 6) as "to-infinitive", "what that character is capable of" [6, 12) as "object" and "noun clause", "that character" [7, 9) as "subject" and "noun phrase", and "capable of" [10, 12) as "subject complement" and "adjectival phrase". The full infinitive phrase in "I want to read the book" is "to read the book"; "the book" is the object of "read". An infinitive of purpose still takes "adverbial" and "infinitive phrase".
- Tag comparative adjectives such as "slower" and "better" on their own tokens and periphrastic forms such as "more dangerous" or "less steep" on the span including the degree word as "comparative adjective". Keep any larger modifier or complement spans and their tags. For "the slower route", keep "noun phrase" and "object" on the whole object and use "comparative adjective" for "slower" instead of "adjectival phrase". Tag comparative subject complements too. Do not use "comparative adjective" for comparative adverbs (as in "runs faster"), ordinary adjectives, or superlatives.
- When the main verb is the past participle selected by perfect HAVE, add "past participle" alongside "verb" on that token, even if an adverb or an inverted subject intervenes. In "has finished", keep "verb" on the whole group, tag "has" as "perfect auxiliary", and give "finished" both "verb" and "past participle". Use the specific form tag in place of the generic "participle". In "She finished early", "finished" is a finite past-tense verb. In "She has been studying", "studying" is the main verb in the -ing form. Neither of those main verbs takes the "past participle" tag.
- In an inverted question, tag the auxiliary and the main verb on separate spans. In "Does the museum close early?", tag "Does" as "do-support auxiliary", "the museum" as "subject" and "noun phrase", and "close" as "verb". Never use "verb" or "verb phrase" for a span that joins the fronted auxiliary to the rest of the verb group across the subject. Keep contiguous verb groups after the subject, such as "have stayed" in "Could she have stayed?".`;

const invalidOutput = () =>
  throwCustomError('Invalid sentence analysis.', 502, 'invalid-model-output');

const hasTag = (segment: Segment, tag: CatalogEntry['label']) =>
  segment.constituents.some(({ label }) => label === tag);

const buildAnalysis = (sentence: string[], spans: Spans) => {
  const ids = new Set<number>();
  const allocateId = () => {
    let id = randomInt(1_000_000_000, 10_000_000_000);
    while (ids.has(id)) id = randomInt(1_000_000_000, 10_000_000_000);
    ids.add(id);
    return id;
  };
  const makeSegment = (begin: number, end: number): Segment => ({
    id: allocateId(),
    begin,
    end,
    constituents: [],
    children: [],
  });
  const addTag = (segment: Segment, label: CatalogEntry['label']) => {
    const entry = catalog.get(label);
    if (!entry) return false;
    if (!hasTag(segment, label)) {
      segment.constituents.push({
        ...entry,
        id: allocateId(),
        type:
          entry.type === 'token' && segment.end - segment.begin > 1
            ? 'token-group'
            : entry.type,
      });
    }
    return true;
  };

  const rootSegment = makeSegment(0, sentence.length);
  const stack = [{ end: sentence.length, segment: rootSegment }];

  const orderedSpans = spans.toSorted(
    (a, b) => a.begin - b.begin || b.end - a.end,
  );
  const terminalObject = /^[.!?]$/u.test(sentence.at(-1) ?? '')
    ? orderedSpans.find(
        ({ end, tags }) =>
          end === sentence.length &&
          tags.includes('object') &&
          (tags.includes('infinitive phrase') || tags.includes('noun clause')),
      )
    : undefined;

  for (const { begin, end, tags } of orderedSpans) {
    if (
      begin >= end ||
      end > sentence.length ||
      sentence.slice(begin, end).every(isPunctuationToken)
    ) {
      return null;
    }

    while (stack.length > 1 && begin >= stack[stack.length - 1].end) {
      stack.pop();
    }
    const { end: parentEnd, segment: parent } = stack[stack.length - 1];
    if (end > parentEnd) return null;

    // Validate original ranges and trim the shared endpoint only in the output tree.
    const segmentEnd =
      terminalObject &&
      end === terminalObject.end &&
      begin >= terminalObject.begin
        ? end - 1
        : end;
    const sameRange =
      parent !== rootSegment &&
      parent.begin === begin &&
      parent.end === segmentEnd;
    const segment = sameRange ? parent : makeSegment(begin, segmentEnd);
    if (!sameRange) parent.children.push(segment);
    if (!sameRange || end !== parentEnd) stack.push({ end, segment });

    for (const label of tags) {
      if (!addTag(segment, label)) return null;
    }
  }

  const completePrepositionalObject = (phrase: Segment) => {
    if (!hasTag(phrase, 'prepositional phrase')) return;
    const tail = phrase.children.at(-1);
    if (
      !tail ||
      tail.begin <= phrase.begin ||
      hasTag(tail, 'prepositional phrase') ||
      !sentence.slice(tail.end, phrase.end).every(isPunctuationToken)
    ) {
      return;
    }

    if (hasTag(tail, 'noun phrase')) {
      const objects = tail.children.filter(
        (child) =>
          hasTag(child, 'prepositional object') &&
          !hasTag(child, 'prepositional phrase'),
      );
      if (objects.length === 1) {
        const [object] = objects;
        object.constituents = object.constituents.filter(
          ({ label }) => label !== 'prepositional object',
        );
        addTag(tail, 'prepositional object');
      }
    }

    const begin = phrase.begin + 1;
    // shortcut: infer only an article and one modifier until longer preposition boundaries are known.
    if (
      phrase.children.length !== 1 ||
      !hasTag(tail, 'prepositional object') ||
      !/^(?:a|an|the)(?: [\p{L}\p{N}-]+)?$/iu.test(
        sentence.slice(begin, tail.begin).join(' '),
      )
    ) {
      return;
    }

    const complement = makeSegment(begin, tail.end);
    addTag(complement, 'noun phrase');
    addTag(complement, 'prepositional object');
    tail.constituents = tail.constituents.filter(
      ({ label }) =>
        label !== 'noun phrase' && label !== 'prepositional object',
    );
    complement.children = tail.constituents.length ? [tail] : tail.children;
    phrase.children[0] = complement;
  };

  let hasUsableTags = false;
  let hasInvalidQuestionObject = false;
  const finalizeSegment = (segment: Segment): Segment[] => {
    completePrepositionalObject(segment);
    if (
      hasTag(segment, 'verb') &&
      segment.children.some((child) => hasTag(child, 'subject complement'))
    ) {
      const first = segment.children[0];
      // The model marked the whole predicate; an untagged one-token prefix is the linking verb.
      if (
        first.begin === segment.begin + 1 &&
        hasTag(first, 'subject complement') &&
        !isPunctuationToken(sentence[segment.begin])
      ) {
        const verb = makeSegment(segment.begin, first.begin);
        addTag(verb, 'verb');
        segment.children.unshift(verb);
      }
      segment.constituents = segment.constituents.filter(
        ({ label }) => label !== 'verb',
      );
      addTag(segment, 'verb phrase');
    }
    if (segment.constituents.some(isVerbGroupTag)) {
      const perfectIndex = segment.children.findIndex((child) =>
        hasTag(child, 'perfect auxiliary'),
      );
      const mainVerb = segment.children[perfectIndex + 1];
      // shortcut: infer adjacent pairs only, extend when interrupted groups can be matched safely.
      if (
        perfectIndex >= 0 &&
        mainVerb?.begin === segment.children[perfectIndex].end &&
        mainVerb.end - mainVerb.begin === 1 &&
        hasTag(mainVerb, 'verb')
      ) {
        addTag(mainVerb, 'past participle');
      }
    }
    if (segment.children.length) {
      const children: Segment[] = [];
      let begin = segment.begin;
      for (const child of segment.children) {
        if (begin < child.begin) children.push(makeSegment(begin, child.begin));
        const previous = children.at(-1);
        // shortcut: extend a tagged to + verb only across one adjacent noun phrase or noun clause tagged as object.
        if (
          previous?.end === child.begin &&
          previous.end - previous.begin === 2 &&
          sentence[previous.begin].toLowerCase() === 'to' &&
          hasTag(previous, 'to-infinitive') &&
          hasTag(previous, 'object') &&
          hasTag(previous, 'infinitive phrase') &&
          (hasTag(child, 'noun clause') || hasTag(child, 'noun phrase')) &&
          hasTag(child, 'object')
        ) {
          const complement = makeSegment(previous.begin, child.end);
          addTag(complement, 'object');
          addTag(complement, 'infinitive phrase');
          previous.constituents = previous.constituents.filter(
            ({ label }) => label !== 'object' && label !== 'infinitive phrase',
          );
          complement.children = [previous, ...finalizeSegment(child)];
          children[children.length - 1] = complement;
        } else {
          children.push(...finalizeSegment(child));
        }
        begin = child.end;
      }
      if (begin < segment.end) children.push(makeSegment(begin, segment.end));
      segment.children = children;
    }

    // Inspect siblings after dropping inner wrappers so an enclosing verb group is corrected too.
    const { children, constituents } = segment;
    const wholeQuestionObject =
      segment.begin === 0 &&
      segment.end >= sentence.length - 1 &&
      sentence.at(-1) === '?' &&
      hasTag(segment, 'object') &&
      hasTag(segment, 'noun phrase');
    const auxiliary =
      wholeQuestionObject || constituents.some(isVerbGroupTag)
        ? children.find((child) =>
            child.constituents.some(({ label }) => auxiliaryTags.has(label)),
          )
        : undefined;
    const crossesSubject =
      auxiliary !== undefined &&
      children.some(
        (child) => child.begin >= auxiliary.end && hasTag(child, 'subject'),
      );
    hasInvalidQuestionObject ||= wholeQuestionObject && crossesSubject;
    segment.constituents = filterRedundantSyntaxTags(
      crossesSubject
        ? constituents.filter((tag) => !isVerbGroupTag(tag))
        : constituents,
      sentence,
      segment.begin,
      segment.end,
    );
    hasUsableTags ||= segment.constituents.length > 0;
    return crossesSubject && segment.constituents.length === 0
      ? children
      : [segment];
  };
  finalizeSegment(rootSegment);
  if (hasInvalidQuestionObject || !hasUsableTags) return null;

  return {
    id: randomUUID(),
    source: 'user',
    createdAt: new Date().toISOString(),
    isAnalyzedByGPT: true,
    sentence,
    rootSegment,
  } as const;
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
  const retryPrompt = `${initial}\n${retryInstruction}\nReturn at least one usable grammatical tag on a non-punctuation token range.`;
  for (const prompt of [initial, retryPrompt]) {
    signal.throwIfAborted();
    const response = await llm
      .invoke(
        [new SystemMessage(`${prompt}\n\n${syntaxTagInstructions}`), tokens],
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
          return invalidOutput();
        }
        throw error;
      });
    signal.throwIfAborted();
    if (response.response_metadata.finish_reason !== 'stop') {
      return invalidOutput();
    }

    let payload: unknown;
    try {
      payload = JSON.parse(response.text);
    } catch {
      return invalidOutput();
    }
    const parsed = analysisSpansSchema.safeParse(payload);
    if (!parsed.success) return invalidOutput();
    const analysis = buildAnalysis(sentence, parsed.data.spans);
    if (analysis) return analysis;
  }
  return invalidOutput();
};
