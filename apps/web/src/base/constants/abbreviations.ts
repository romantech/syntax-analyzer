export const ABBREVIATIONS: Record<string, string> = {
  // Preserve ambiguous 's, 'd and ain't so the model can interpret them in context.
  "ain't": "ain't",
  "can't": 'cannot',
  "won't": 'will not',
  "let's": 'let us',
  "i'm": 'I am',
  "i've": 'I have',
  "i'll": 'I will',
  "'ll": ' will',
  "'ve": ' have',
  "'re": ' are',
  "'m": ' am',
  "n't": ' not',
};
