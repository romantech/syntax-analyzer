module.exports = [
  {
    sentence:
      "Muse's success has opened the door to the possibility of a broader range of offerings from Meta .",
    spans: [
      { begin: 4, end: 6, tags: ['object', 'noun phrase'] },
      { begin: 6, end: 17, tags: ['prepositional phrase'] },
      { begin: 7, end: 17, tags: ['noun phrase', 'prepositional object'] },
      { begin: 9, end: 17, tags: ['prepositional phrase'] },
      { begin: 10, end: 17, tags: ['noun phrase', 'prepositional object'] },
      { begin: 13, end: 17, tags: ['prepositional phrase'] },
      { begin: 14, end: 17, tags: ['noun phrase', 'prepositional object'] },
      { begin: 15, end: 17, tags: ['prepositional phrase'] },
      { begin: 16, end: 17, tags: ['prepositional object'] },
    ],
  },
  {
    sentence: 'The guard opened the door to the vault .',
    spans: [
      { begin: 3, end: 8, tags: ['object', 'noun phrase'] },
      { begin: 5, end: 8, tags: ['prepositional phrase'] },
      { begin: 6, end: 8, tags: ['noun phrase', 'prepositional object'] },
    ],
  },
  {
    sentence: 'The ruling paved the way for a settlement .',
    spans: [
      { begin: 3, end: 5, tags: ['object', 'noun phrase'] },
      { begin: 5, end: 8, tags: ['prepositional phrase'] },
      { begin: 6, end: 8, tags: ['noun phrase', 'prepositional object'] },
    ],
  },
  {
    sentence: 'They measured the distance from the station to the museum .',
    spans: [
      { begin: 2, end: 10, tags: ['object', 'noun phrase'] },
      { begin: 4, end: 7, tags: ['prepositional phrase'] },
      { begin: 5, end: 7, tags: ['noun phrase', 'prepositional object'] },
      { begin: 7, end: 10, tags: ['prepositional phrase'] },
      { begin: 8, end: 10, tags: ['noun phrase', 'prepositional object'] },
    ],
  },
];
