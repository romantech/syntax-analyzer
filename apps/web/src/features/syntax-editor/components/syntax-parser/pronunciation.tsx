import { Box, Button, Icon, IconButton } from '@chakra-ui/react';
import { Square, Volume2 } from 'lucide-react';
import {
  createContext,
  type ReactNode,
  use,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';
import { showToast } from '@/lib/toast';
import ToggleLabel from './toggle-label';

// On macOS, Chrome can lose the next utterance while the voice is still stopping.
const CANCEL_SETTLE_MS = 100;

const Playback = createContext<{
  active: string | null;
  toggle: (id: string, text: string) => void;
} | null>(null);

function englishVoice(voices: SpeechSynthesisVoice[]) {
  const local = voices.filter((voice) => voice.localService && /^en([-_]|$)/i.test(voice.lang));
  const american = local.filter((voice) => /^en[-_]US([-_]|$)/i.test(voice.lang));
  // Chrome on macOS can list novelty voices first with no default English voice.
  return (
    american.find((voice) => voice.default) ??
    american.find((voice) => voice.name === 'Samantha') ??
    american[0] ??
    local.find((voice) => voice.default) ??
    local[0]
  );
}

export function PronunciationProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const [active, setActive] = useState<string | null>(null);
  const readyAt = useRef(0);
  const current = useRef<{ id: string; cancel: () => void } | null>(null);

  const stop = useCallback(() => {
    const previous = current.current;
    if (!previous) return;
    // cancel() can deliver an error or end event after the next utterance starts.
    current.current = null;
    setActive(null);
    previous.cancel();
  }, []);

  useEffect(() => {
    // Start voice discovery before the first tap so playback can use the user gesture.
    try {
      window.speechSynthesis?.getVoices();
    } catch {
      // Retry on demand and only report errors when the user requests playback.
    }
    const onVisibilityChange = () => {
      if (document.hidden) stop();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', stop);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', stop);
      stop();
    };
  }, [stop]);

  function toggle(id: string, text: string) {
    const same = current.current?.id === id;
    stop();
    if (same) return;

    const synth = window.speechSynthesis;
    if (!synth || typeof window.SpeechSynthesisUtterance !== 'function') {
      showToast({ status: 'error', title: t('speech.unsupported') });
      return;
    }

    const request = { id, cancel: clearPending };
    current.current = request;
    setActive(id);
    const onVoicesChanged = () => play();
    let timeout: number | undefined;

    function clearPending() {
      window.clearTimeout(timeout);
      synth.removeEventListener('voiceschanged', onVoicesChanged);
    }

    function finish(error?: string) {
      if (current.current !== request) return;
      clearPending();
      current.current = null;
      setActive(null);
      if (error) showToast({ status: 'error', title: error });
    }

    function play(finalAttempt = false) {
      if (current.current !== request) return;
      try {
        const voices = synth.getVoices();
        if (!voices.length && !finalAttempt) {
          if (timeout !== undefined) return;
          synth.addEventListener('voiceschanged', onVoicesChanged);
          timeout = window.setTimeout(() => play(true), 2000);
          return;
        }
        clearPending();
        const voice = englishVoice(voices);
        if (!voice) return finish(t('speech.noVoice'));

        const utterance = new SpeechSynthesisUtterance(text);
        utterance.voice = voice;
        utterance.lang = voice.lang;
        utterance.onstart = () => window.clearTimeout(timeout);
        utterance.onend = () => finish();
        utterance.onerror = () => finish(t('speech.failed'));
        request.cancel = () => {
          clearPending();
          synth.cancel();
          readyAt.current = performance.now() + CANCEL_SETTLE_MS;
        };
        // Recover if the engine accepted the utterance but never starts it.
        timeout = window.setTimeout(() => {
          if (current.current !== request) return;
          stop();
          showToast({ status: 'error', title: t('speech.failed') });
        }, 5000);
        synth.speak(utterance);
      } catch {
        finish(t('speech.failed'));
      }
    }

    const delay = readyAt.current - performance.now();
    if (delay > 0) {
      timeout = window.setTimeout(() => {
        timeout = undefined;
        play();
      }, delay);
    } else play();
  }

  return <Playback value={{ active, toggle }}>{children}</Playback>;
}

const ACCENT = 'var(--pronunciation-accent)';
const TINT_HOVER = `color-mix(in srgb, ${ACCENT} 10%, transparent)`;
const TINT_PLAYING = `color-mix(in srgb, ${ACCENT} 14%, transparent)`;
const TINT_PLAYING_HOVER = `color-mix(in srgb, ${ACCENT} 22%, transparent)`;
const TINT_ACTIVE = `color-mix(in srgb, ${ACCENT} 24%, transparent)`;
const RING_PLAYING = `inset 0 0 0 1px color-mix(in srgb, ${ACCENT} 34%, transparent)`;

export function PronunciationButton({ text, word = false }: { text: string; word?: boolean }) {
  const { t } = useTranslation();
  const playback = use(Playback);
  const id = useId();
  if (!playback) return null;

  const playing = playback.active === id;

  if (word) {
    const label = playing
      ? t('speech.stopWord', { word: text })
      : t('speech.playWord', { word: text });
    return (
      <IconButton
        type="button"
        variant="plain"
        colorPalette="teal"
        color="teal.fg"
        boxSize={11}
        flexShrink={0}
        focusRingOffset="-2px"
        aria-label={label}
        title={label}
        data-playing={playing ? '' : undefined}
        onClick={() => playback.toggle(id, text)}
        css={{
          '--pronunciation-accent': 'colors.teal.accent',
          '@media (hover: hover) and (pointer: fine)': {
            '&:hover [data-pronunciation-indicator]': {
              bg: playing ? TINT_PLAYING_HOVER : TINT_HOVER,
            },
          },
          '&:active [data-pronunciation-indicator]': {
            bg: TINT_ACTIVE,
            transform: 'scale(0.94)',
          },
          '@media (prefers-reduced-motion: reduce)': {
            '&:active [data-pronunciation-indicator]': {
              transform: 'none',
            },
          },
        }}
      >
        <Box
          as="span"
          data-pronunciation-indicator=""
          display="inline-flex"
          alignItems="center"
          justifyContent="center"
          boxSize={7}
          borderRadius="full"
          bg={playing ? TINT_PLAYING : 'transparent'}
          boxShadow={playing ? RING_PLAYING : 'none'}
          transition="background-color 160ms ease-out, box-shadow 160ms ease-out, transform 160ms ease-out"
          _motionReduce={{ transition: 'none' }}
        >
          {playing ? (
            <Icon as={Square} boxSize={2.5} fill="currentColor" strokeWidth={1.75} aria-hidden />
          ) : (
            <Icon as={Volume2} boxSize={4.5} aria-hidden />
          )}
        </Box>
      </IconButton>
    );
  }

  return (
    <Button
      type="button"
      variant="plain"
      colorPalette="teal"
      color="teal.fg"
      size="sm"
      px={{ base: 2, lg: 3 }}
      minH={{ base: 11, lg: 9 }}
      gap={2}
      flexShrink={0}
      bg={playing ? TINT_PLAYING : 'transparent'}
      boxShadow={playing ? RING_PLAYING : 'none'}
      transition="background-color 160ms ease-out, box-shadow 160ms ease-out"
      _motionReduce={{ transition: 'none' }}
      data-playing={playing ? '' : undefined}
      onClick={() => playback.toggle(id, text)}
      css={{
        '--pronunciation-accent': 'colors.teal.accent',
        '@media (pointer: coarse)': { minH: '44px' },
        '@media (hover: hover) and (pointer: fine)': {
          '&:hover': { bg: playing ? TINT_PLAYING_HOVER : TINT_HOVER },
        },
        '&:active': { bg: TINT_ACTIVE },
      }}
    >
      <Box
        as="span"
        display="inline-flex"
        alignItems="center"
        justifyContent="center"
        boxSize={4}
        flexShrink={0}
      >
        {playing ? (
          <Icon as={Square} boxSize={2.5} fill="currentColor" strokeWidth={1.75} aria-hidden />
        ) : (
          <Icon as={Volume2} boxSize={4} aria-hidden />
        )}
      </Box>
      <ToggleLabel
        active={playing}
        label={t('speech.playSentence')}
        activeLabel={t('speech.stopSentence')}
      />
    </Button>
  );
}
