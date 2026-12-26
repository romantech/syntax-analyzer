import { isPunctuation } from '@/base';
import { Token } from '@/features/syntax-editor';

const highlight = {
  bg: 'yellow.muted',
  boxShadow: 'inset 0 -2px {colors.yellow.500}',
};

// Center the highlight on the text line, leaving the rest of the 44px tap target clear.
const tapHighlight = {
  _before: {
    ...highlight,
    content: '""',
    position: 'absolute',
    zIndex: -1,
    insetInline: 0,
    top: 'calc(0.5lh - 0.6em)',
    height: '1.2em',
    borderRadius: 'inherit',
  },
} as const;

interface TokensProps {
  sentence: string[];
  isTapMode: boolean;
  highlighted: number[];
  maskText?: boolean;
}

export default function TokenList({
  sentence,
  isTapMode,
  highlighted,
  maskText = false,
}: TokensProps) {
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
        data-ph-mask={maskText ? '' : undefined}
        data-explained={highlighted.includes(i) || undefined}
        css={{
          '&[data-explained]': {
            color: 'fg',
            ...(isTapMode ? tapHighlight : highlight),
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
