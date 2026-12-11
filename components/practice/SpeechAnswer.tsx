"use client";

import { useState } from "react";
import { Mic, Square, RotateCcw } from "lucide-react";
import { QuestionOption } from "@/types/quran";
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition";
import {
  containsArabic,
  findBestMatch,
  normalizeArabic,
} from "@/lib/arabic-match";

// Below this score the recitation is treated as a different verse (wrong).
const MIN_MATCH_SCORE = 0.4;
// Shorter transcripts (letters, spaces ignored) are too ambiguous to judge.
const MIN_TRANSCRIPT_LETTERS = 6;

type SpeechAnswerProps = {
  options: QuestionOption[];
  disabled?: boolean;
  t: Record<string, string>;
  /** Called before recording starts, e.g. to pause recitation audio. */
  onBeforeStart?: () => void;
  /**
   * Submit the answer. `option` is the matched option, or null when the
   * recitation does not match any option (counted as a wrong answer).
   */
  onSubmit: (option: QuestionOption | null, transcript: string) => void;
  onFallback: () => void;
};

export function SpeechAnswer({
  options,
  disabled,
  t,
  onBeforeStart,
  onSubmit,
  onFallback,
}: SpeechAnswerProps) {
  const {
    isSupported,
    isListening,
    transcript,
    setTranscript,
    error,
    errorDetail,
    start,
    stop,
    reset,
  } = useSpeechRecognition("ar-SA");

  const [checkError, setCheckError] = useState<string | null>(null);

  const handleToggle = () => {
    if (isListening) {
      stop();
      return;
    }
    setCheckError(null);
    onBeforeStart?.();
    start();
  };

  const handleClear = () => {
    reset();
    setCheckError(null);
  };

  const handleCheck = () => {
    if (isListening) stop();
    const text = transcript.trim();

    // Technical problems: not counted, the user can try again.
    if (!text) {
      setCheckError(t.speechErrorNoTranscript);
      return;
    }
    if (!containsArabic(text)) {
      setCheckError(t.speechErrorWrongLanguage);
      return;
    }
    if (normalizeArabic(text).replace(/\s/g, "").length < MIN_TRANSCRIPT_LETTERS) {
      setCheckError(t.speechTooShort);
      return;
    }

    setCheckError(null);
    const best = findBestMatch(text, options);
    // A different verse was recited: submit it as a wrong answer.
    onSubmit(best && best.score >= MIN_MATCH_SCORE ? best.item : null, text);
  };

  if (isSupported === null) return null;

  if (!isSupported) {
    return (
      <div className="w-full p-5 rounded-2xl border border-border bg-muted/20 text-center space-y-4">
        <p className="text-sm text-muted-foreground">{t.speechUnsupported}</p>
        <button
          onClick={onFallback}
          className="px-5 py-2 rounded-full border border-border text-sm font-medium hover:bg-muted/50 transition-colors cursor-pointer"
        >
          {t.speechFallback}
        </button>
      </div>
    );
  }

  const errorMessage =
    error === "permission"
      ? t.speechErrorPermission
      : error === "network"
        ? t.speechErrorNetwork
        : error === "no-speech"
          ? t.speechErrorNoTranscript
          : error === "wrong-language"
            ? t.speechErrorWrongLanguage
            : error === "generic"
              ? `${t.speechErrorGeneric} (${errorDetail ?? "unknown"})`
              : checkError;

  return (
    <div className="w-full p-5 rounded-2xl border border-border bg-card space-y-4">
      <div className="text-center space-y-1">
        <p className="font-semibold">{t.speechTitle}</p>
        <p className="text-xs text-muted-foreground">{t.speechHint}</p>
      </div>

      <div className="flex flex-col items-center gap-2">
        <button
          onClick={handleToggle}
          disabled={disabled}
          aria-pressed={isListening}
          className={`flex items-center gap-2 px-6 py-3 rounded-full text-sm font-medium transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
            isListening
              ? "bg-red-500 hover:bg-red-600 text-white animate-pulse"
              : "bg-primary hover:bg-primary/90 text-primary-foreground shadow-md"
          }`}
        >
          {isListening ? <Square size={18} /> : <Mic size={18} />}
          <span>{isListening ? t.speechStop : t.speechStart}</span>
        </button>
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {isListening ? t.speechListening : t.speechReady}
        </p>
      </div>

      <div className="space-y-2">
        <label
          htmlFor="speech-transcript"
          className="text-xs font-medium text-muted-foreground uppercase tracking-wider"
        >
          {t.speechInputLabel}
        </label>
        <textarea
          id="speech-transcript"
          dir="rtl"
          lang="ar"
          rows={3}
          value={transcript}
          disabled={disabled}
          onChange={(e) => {
            setTranscript(e.target.value);
            setCheckError(null);
          }}
          placeholder={t.speechInputPlaceholder}
          className="w-full p-3 rounded-xl border border-border bg-background font-arabic text-lg leading-loose resize-none focus:outline-none focus:ring-2 focus:ring-primary/40 placeholder:text-sm placeholder:font-sans"
        />
        {!transcript && !isListening && !errorMessage && (
          <p className="text-xs text-muted-foreground/70">{t.speechIdle}</p>
        )}
      </div>

      {errorMessage && (
        <p className="text-sm text-amber-600 dark:text-amber-400" role="alert">
          {errorMessage}
        </p>
      )}

      <p className="text-xs text-muted-foreground/80 text-center">
        {t.speechWarning}
      </p>

      <div className="flex gap-3">
        <button
          onClick={handleClear}
          disabled={disabled || (!transcript && !isListening)}
          className="flex items-center justify-center gap-2 px-4 py-3 rounded-full border border-border text-sm font-medium hover:bg-muted/50 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <RotateCcw size={16} />
          {t.speechClear}
        </button>
        <button
          onClick={handleCheck}
          disabled={disabled || !transcript.trim()}
          className="flex-1 py-3 rounded-full bg-foreground text-background text-sm font-medium hover:bg-foreground/90 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {disabled ? "..." : t.speechSubmit}
        </button>
      </div>
    </div>
  );
}
