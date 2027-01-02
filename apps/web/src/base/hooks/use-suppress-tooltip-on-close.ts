import { useEffect, useState } from 'react';

export function useSuppressTooltipOnClose() {
  const [suppressed, setSuppressed] = useState(false);

  useEffect(() => {
    if (!suppressed) return undefined;
    const clear = () => setSuppressed(false);
    window.addEventListener('pointermove', clear, { once: true });
    window.addEventListener('focusout', clear, { once: true });
    return () => {
      window.removeEventListener('pointermove', clear);
      window.removeEventListener('focusout', clear);
    };
  }, [suppressed]);

  return {
    suppressed,
    onOpenChange(wasOpen: boolean, nextOpen: boolean) {
      if (wasOpen && !nextOpen) setSuppressed(true);
    },
  };
}
