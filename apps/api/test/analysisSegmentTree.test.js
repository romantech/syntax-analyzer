const assert = require('node:assert/strict');
const { test } = require('node:test');
const {
  buildAnalysisSegmentTree,
} = require('../dist/services/openAI/analysisSegmentTree');

const treeShape = ({ begin, end, constituents, children }) => ({
  range: [begin, end],
  tags: constituents.map(({ label }) => label),
  children: children.map(treeShape),
});

test('trims nested complements and merges ranges that become identical', () => {
  const sentence = ['I', 'want', 'to', 'be', 'happy', '.'];
  const spans = [
    { begin: 4, end: 5, tags: ['adjective'] },
    { begin: 2, end: 4, tags: ['to-infinitive'] },
    { begin: 4, end: 6, tags: ['subject complement', 'adjectival phrase'] },
    { begin: 2, end: 6, tags: ['object', 'infinitive phrase'] },
    { begin: 0, end: 1, tags: ['subject'] },
    { begin: 1, end: 2, tags: ['verb'] },
  ];

  assert.deepEqual(treeShape(buildAnalysisSegmentTree(sentence, spans)), {
    range: [0, 6],
    tags: [],
    children: [
      { range: [0, 1], tags: ['subject'], children: [] },
      { range: [1, 2], tags: ['verb'], children: [] },
      {
        range: [2, 5],
        tags: ['object', 'infinitive phrase'],
        children: [
          { range: [2, 4], tags: ['to-infinitive'], children: [] },
          {
            range: [4, 5],
            tags: ['subject complement', 'adjectival phrase', 'adjective'],
            children: [],
          },
        ],
      },
      { range: [5, 6], tags: [], children: [] },
    ],
  });

  const crossingSpan = { begin: 1, end: 5, tags: ['verb phrase'] };
  assert.equal(
    buildAnalysisSegmentTree(sentence, [...spans, crossingSpan]),
    null,
  );
});

test('corrects a linking verb and a nested prepositional object', () => {
  const sentence = ['Maya', 'was', 'proud', 'of', 'the', 'team', '.'];
  const spans = [
    { begin: 0, end: 1, tags: ['subject'] },
    { begin: 1, end: 6, tags: ['verb'] },
    { begin: 2, end: 6, tags: ['subject complement'] },
    { begin: 3, end: 6, tags: ['prepositional phrase'] },
    { begin: 5, end: 6, tags: ['prepositional object'] },
  ];

  assert.deepEqual(treeShape(buildAnalysisSegmentTree(sentence, spans)), {
    range: [0, 7],
    tags: [],
    children: [
      { range: [0, 1], tags: ['subject'], children: [] },
      {
        range: [1, 6],
        tags: ['verb phrase'],
        children: [
          { range: [1, 2], tags: ['verb'], children: [] },
          {
            range: [2, 6],
            tags: ['subject complement'],
            children: [
              { range: [2, 3], tags: [], children: [] },
              {
                range: [3, 6],
                tags: ['prepositional phrase'],
                children: [
                  { range: [3, 4], tags: [], children: [] },
                  {
                    range: [4, 6],
                    tags: ['noun phrase', 'prepositional object'],
                    children: [],
                  },
                ],
              },
            ],
          },
        ],
      },
      { range: [6, 7], tags: [], children: [] },
    ],
  });
});
