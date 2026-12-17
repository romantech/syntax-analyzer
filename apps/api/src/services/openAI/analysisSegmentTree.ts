import { randomInt } from 'node:crypto';
import { SYNTAX_CONSTITUENTS } from 'syntax-analyzer-shared/syntax-constituents.js';
import {
  filterRedundantSyntaxTags,
  isPunctuationToken,
  needsRelativePronoun,
} from 'syntax-analyzer-shared/syntax-tags.js';

type CatalogEntry = (typeof SYNTAX_CONSTITUENTS)[number];
type AnalysisSpan = {
  begin: number;
  end: number;
  tags: CatalogEntry['label'][];
};
type SpanNode = AnalysisSpan & { children: SpanNode[] };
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

const hasTag = (segment: Segment, tag: CatalogEntry['label']) =>
  segment.constituents.some(({ label }) => label === tag);
const isStandaloneDeterminer = (segment: Segment) =>
  segment.end === segment.begin + 1 &&
  segment.constituents.length === 1 &&
  hasTag(segment, 'determiner');

const buildSpanTree = (sentence: string[], orderedSpans: AnalysisSpan[]) => {
  const root: SpanNode = {
    begin: 0,
    end: sentence.length,
    tags: [],
    children: [],
  };
  const stack = [root];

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
    const parent = stack[stack.length - 1];
    if (end > parent.end) return null;

    // In "to split up" keep the full infinitive and the verb "split up".
    // Neither "to" alone nor a crossing "to split" is a useful extra span.
    if (
      tags.length === 1 &&
      tags[0] === 'to-infinitive' &&
      sentence[begin].toLowerCase() === 'to' &&
      end <= begin + 2 &&
      parent.begin === begin &&
      parent.end > begin + 2 &&
      parent.tags.includes('infinitive phrase') &&
      orderedSpans.some(
        (span) =>
          span.begin === begin + 1 &&
          span.end === parent.end &&
          (span.tags.includes('verb') || span.tags.includes('verb phrase')),
      )
    ) {
      continue;
    }

    if (parent !== root && parent.begin === begin && parent.end === end) {
      parent.tags.push(...tags);
    } else {
      const node: SpanNode = { begin, end, tags: [...tags], children: [] };
      parent.children.push(node);
      stack.push(node);
    }
  }

  return root;
};

const modifierTags: AnalysisSpan['tags'] = [
  'adverbial',
  'adverbial clause',
  'dependent clause',
  'prepositional phrase',
];
const predicateTags: AnalysisSpan['tags'] = [
  'gerund phrase',
  'participle phrase',
  'verb phrase',
  'prepositional object',
];
const ingTags: AnalysisSpan['tags'] = ['gerund', 'participle', 'verb'];

// Require a tagged -ing predicate covering the rest of the modifier. In
// "after reading became difficult", "reading" is the subject of a finite clause.
const correctIngModifier = (
  node: SpanNode,
  sentence: string[],
  topLevel: boolean,
) => {
  const { begin, end, tags, children } = node;
  const word = sentence[begin].toLowerCase();
  const reduced = word === 'while' || word === 'when';
  if (!reduced && !['before', 'after', 'without'].includes(word)) return;

  // A PP inside a noun phrase or a selected complement need not be adverbial.
  const timePhrase =
    topLevel && word !== 'without' && tags.includes('prepositional phrase');
  const adverbial =
    tags.includes('adverbial') || tags.includes('adverbial clause');
  if (
    (!timePhrase && !adverbial) ||
    !tags.every((tag) => modifierTags.includes(tag))
  ) {
    return;
  }

  const body = children.at(-1);
  if (
    body?.begin !== begin + 1 ||
    (children.length > 1 &&
      !children[0].tags.every(
        (tag) => tag === 'preposition' || tag === 'conjunction',
      )) ||
    !/ing$/iu.test(sentence[body.begin]) ||
    (body.end !== end &&
      !(body.end === end - 1 && /^[.!?]$/u.test(sentence[end - 1])))
  ) {
    return;
  }

  const single = body.end === body.begin + 1;
  const head = single ? body : body.children[0];
  if (
    head?.begin !== body.begin ||
    head.end !== head.begin + 1 ||
    !head.tags.some((tag) => ingTags.includes(tag)) ||
    !head.tags.every(
      (tag) => ingTags.includes(tag) || predicateTags.includes(tag),
    ) ||
    (!single && !body.tags.every((tag) => predicateTags.includes(tag)))
  ) {
    return;
  }

  node.end = body.end;
  node.tags = [
    'adverbial',
    reduced ? 'adverbial clause' : 'prepositional phrase',
  ];
  node.children = [
    {
      begin,
      end: begin + 1,
      tags: [reduced ? 'conjunction' : 'preposition'],
      children: [],
    },
    body,
  ];
  head.tags = [reduced ? 'participle' : 'gerund'];
  if (!single) body.tags = [reduced ? 'participle phrase' : 'gerund phrase'];
  if (!reduced) body.tags.unshift('prepositional object');
};

const correctSegmentTree = (
  sentence: string[],
  root: SpanNode,
  orderedSpans: AnalysisSpan[],
) => {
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

  const rootSegment = makeSegment(root.begin, root.end);
  const terminalObject = /^[.!?]$/u.test(sentence.at(-1) ?? '')
    ? orderedSpans.find(
        ({ end, tags }) =>
          end === sentence.length &&
          tags.includes('object') &&
          (tags.includes('infinitive phrase') ||
            tags.includes('noun clause') ||
            tags.includes('noun phrase')),
      )
    : undefined;

  const appendSegment = (parent: Segment, node: SpanNode): boolean => {
    correctIngModifier(node, sentence, parent === rootSegment);
    const { begin, end, tags, children } = node;
    const segmentEnd =
      terminalObject &&
      end === terminalObject.end &&
      begin >= terminalObject.begin
        ? end - 1
        : end;
    // A child can become coextensive with its parent after the trim.
    const sameRange =
      parent !== rootSegment &&
      parent.begin === begin &&
      parent.end === segmentEnd;
    const segment = sameRange ? parent : makeSegment(begin, segmentEnd);
    if (!sameRange) parent.children.push(segment);

    for (const label of tags) {
      if (!addTag(segment, label)) return false;
    }
    return children.every((child) => appendSegment(segment, child));
  };
  if (!root.children.every((child) => appendSegment(rootSegment, child))) {
    return null;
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
    const prefix = phrase.children.slice(0, -1);
    // shortcut: infer only an article and one modifier until longer preposition boundaries are known.
    if (
      prefix.length > 1 ||
      prefix.some(
        (child) => child.begin !== begin || !isStandaloneDeterminer(child),
      ) ||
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
    complement.children = [
      ...prefix,
      ...(tail.constituents.length ? [tail] : tail.children),
    ];
    phrase.children = [complement];
  };

  const completeSubject = (
    parent: Segment,
    determiner: Segment,
    head: Segment,
  ) => {
    // Only extend across a tagged determiner or one untagged article.
    if (
      head.end !== head.begin + 1 ||
      !hasTag(head, 'subject') ||
      determiner.end !== head.begin ||
      determiner.end !== determiner.begin + 1 ||
      (!isStandaloneDeterminer(determiner) &&
        (determiner.constituents.length !== 0 ||
          !/^(?:a|an|the)$/iu.test(sentence[determiner.begin])))
    ) {
      return;
    }

    const atParentStart = parent.begin === determiner.begin;
    const sharesParentRange =
      parent !== rootSegment && atParentStart && parent.end === head.end;
    if (sharesParentRange && !hasTag(parent, 'noun phrase')) return;

    const parentIsSubject =
      atParentStart &&
      hasTag(parent, 'subject') &&
      hasTag(parent, 'noun phrase');
    const subject =
      sharesParentRange || parentIsSubject
        ? parent
        : makeSegment(determiner.begin, head.end);
    addTag(subject, 'subject');
    addTag(subject, 'noun phrase');
    addTag(determiner, 'determiner');
    head.constituents = head.constituents.filter(
      ({ label }) => label !== 'subject',
    );
    return subject;
  };

  let hasUsableTags = false;
  let hasInvalidQuestionObject = false;
  const finalizeSegment = (segment: Segment): Segment[] => {
    completePrepositionalObject(segment);
    if (needsRelativePronoun(segment, sentence)) {
      addTag(segment.children[0], 'relative pronoun');
    }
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
        const subject = previous && completeSubject(segment, previous, child);
        if (previous && subject && subject !== segment) {
          subject.children = [previous, child];
          children.splice(-1, 1, ...finalizeSegment(subject));
          begin = child.end;
          continue;
        }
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

  return rootSegment;
};

export const buildAnalysisSegmentTree = (
  sentence: string[],
  spans: AnalysisSpan[],
) => {
  const orderedSpans = spans.toSorted(
    (a, b) => a.begin - b.begin || b.end - a.end,
  );
  const root = buildSpanTree(sentence, orderedSpans);
  return root ? correctSegmentTree(sentence, root, orderedSpans) : null;
};
