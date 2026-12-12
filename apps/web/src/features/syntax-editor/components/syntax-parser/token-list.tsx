import { isPunctuation } from '@/base';
import { Token } from '@/features/syntax-editor';

interface TokensProps {
  sentence: string[];
  isTapMode: boolean;
  highlighted: number[];
}

export default function TokenList({ sentence, isTapMode, highlighted }: TokensProps) {
  const tokenCount = new Map<string, number>();

  return sentence.map((token, i) => {
    const isNextTokenPunctuation = isPunctuation(sentence[i + 1]);
    const isCurrentTokenPunctuation = isPunctuation(token);
    const occurrence = tokenCount.get(token) ?? 0;
    const tokenKey = `${token}-${occurrence}`;

    tokenCount.set(token, occurrence + 1);

    const spaceAfter = isNextTokenPunctuation ? 0 : '3px';
    const spaceBefore = isCurrentTokenPunctuation ? 0 : '3px';

    return (
      <Token
        token={token}
        data-explained={highlighted.includes(i) || undefined}
        css={{
          '&[data-explained]': {
            bg: 'yellow.muted',
            color: 'fg',
            boxShadow: 'inset 0 -2px {colors.yellow.500}',
          },
        }}
        key={tokenKey}
        paddingRight={spaceAfter}
        paddingLeft={spaceBefore}
        minW={isTapMode && !isCurrentTokenPunctuation ? 6 : undefined}
        textAlign={isTapMode ? 'center' : undefined}
        index={i}
        isTapMode={isTapMode}
      />
    );
  });
}
