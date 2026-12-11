import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

// Minimal typings: the Web Speech API is not part of TypeScript's DOM lib.
interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionErrorEventLike {
  error: string;
}
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

export type SpeechErrorCode =
  | "permission"
  | "network"
  | "no-speech"
  | "wrong-language"
  | "generic";

const ARABIC_LETTER = /[\u0621-\u064A]/;

/**
 * Brave exposes webkitSpeechRecognition but blocks the Google speech service
 * behind it, so every attempt fails. Treat it as unsupported.
 */
function isBrave(): boolean {
  const nav = navigator as Navigator & { brave?: { isBrave?: unknown } };
  return typeof nav.brave?.isBrave === "function";
}

function getRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

const noopSubscribe = () => () => {};

function mapError(code: string): SpeechErrorCode | null {
  switch (code) {
    case "aborted":
      return null;
    case "not-allowed":
    case "service-not-allowed":
    case "audio-capture":
      return "permission";
    case "network":
      return "network";
    case "no-speech":
      return "no-speech";
    default:
      return "generic";
  }
}

export function useSpeechRecognition(lang = "ar-SA") {
  // null on the server / during hydration, then true or false on the client.
  const isSupported = useSyncExternalStore<boolean | null>(
    noopSubscribe,
    () => getRecognitionCtor() !== null && !isBrave(),
    () => null,
  );
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [error, setError] = useState<SpeechErrorCode | null>(null);
  // Raw error code from the browser, shown to help debugging generic errors.
  const [errorDetail, setErrorDetail] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  // Text that existed before the current recording started (e.g. manual edits).
  const baseTextRef = useRef("");
  const transcriptRef = useRef("");
  useEffect(() => {
    transcriptRef.current = transcript;
  }, [transcript]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
      recognitionRef.current = null;
    };
  }, []);

  const start = useCallback(() => {
    const Ctor = getRecognitionCtor();
    if (!Ctor || recognitionRef.current) return;

    const recognition = new Ctor();
    recognition.lang = lang;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    baseTextRef.current = transcriptRef.current.trim();

    recognition.onresult = (event) => {
      let text = "";
      let droppedNonArabic = false;
      for (let i = 0; i < event.results.length; i++) {
        const part = event.results[i][0].transcript;
        // Some engines (e.g. Edge) occasionally ignore `lang` and return
        // Hindi/English text for Qur'anic recitation. Drop those segments.
        if (ARABIC_LETTER.test(part)) {
          text += part + " ";
        } else if (part.trim()) {
          droppedNonArabic = true;
        }
      }
      if (droppedNonArabic && !text.trim()) {
        setError("wrong-language");
      } else if (text.trim()) {
        setError(null);
      }
      const combined = [baseTextRef.current, text.trim()]
        .filter(Boolean)
        .join(" ");
      setTranscript(combined);
    };

    recognition.onerror = (event) => {
      const mapped = mapError(event.error);
      if (mapped) {
        setError(mapped);
        setErrorDetail(event.error);
      }
    };

    recognition.onend = () => {
      recognitionRef.current = null;
      setIsListening(false);
    };

    setError(null);
    setErrorDetail(null);
    recognitionRef.current = recognition;
    try {
      recognition.start();
      setIsListening(true);
    } catch {
      recognitionRef.current = null;
      setError("generic");
      setErrorDetail("start-failed");
    }
  }, [lang]);

  const stop = useCallback(() => {
    recognitionRef.current?.stop();
  }, []);

  const reset = useCallback(() => {
    recognitionRef.current?.abort();
    recognitionRef.current = null;
    baseTextRef.current = "";
    setIsListening(false);
    setTranscript("");
    setError(null);
    setErrorDetail(null);
  }, []);

  return {
    isSupported,
    isListening,
    transcript,
    setTranscript,
    error,
    errorDetail,
    setError,
    start,
    stop,
    reset,
  };
}
