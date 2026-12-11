"use client";

import { useState } from "react";
import { Mic, Square, RotateCcw } from "lucide-react";
import { QuestionOption } from "@/types/quran";
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition";
import { containsArabic, findBestMatch } from "@/lib/arabic-match";

// Below this score the transcript is considered not to match any option.
const MIN_MATCH_SCORE = 0.4;

type SpeechAnswerProps = {
  options: QuestionOption[];
  disabled?: boolean;
  t: Record<string, string>;
  /** Called before recording starts, e.g. to pause recitation audio. */
  onBeforeStart?: () => void;
  onMatch: (option: QuestionOption | null) => void;
  onFallback: () => void;
};

export function SpeechAnswer({
  options,
  disabled,
  t,
  onBeforeStart,
  onMatch,
  onFallback,
}: SpeechAnswerProps) {
  const {
    isSupported,
    isListening,
    transcript,
    setTranscript,
    error,
    start,
    stop,
    reset,
  } = useSpeechRecognition("ar-SA");

  const [matchError, setMatchError] = useState<string | null>(null);
  const [score, setScore] = useState<number | null>(null);

  const clearResult = () => {
    setMatchError(null);
    setScore(null);
    onMatch(null);
  };

  const handleToggle = () => {
    if (isListening) {
      stop();
      return;
    }
    clearResult();
    onBeforeStart?.();
    start();
  };

  const handleClear = () => {
    reset();
    clearResult();
  };

  const handleCheck = () => {
    if (isListening) stop();
    const text = transcript.trim();

    if (!text) {
      setMatchError(t.speechErrorNoTranscript);
      return;
    }
    if (!containsArabic(text)) {
      setMatchError(t.speechErrorWrongLanguage);
      return;
    }

    const best = findBestMatch(text, options);
    if (!best || best.score < MIN_MATCH_SCORE) {
      setScore(best?.score ?? 0);
      setMatchError(t.speechNoMatch);
      onMatch(null);
      return;
    }

    setMatchError(null);
    setScore(best.score);
    onMatch(best.item);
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
          : error === "generic"
            ? t.speechErrorGeneric
            : matchError;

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
            clearResult();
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

      {score !== null && !matchError && (
        <p className="text-xs text-muted-foreground text-center">
          {t.speechAccuracy}:{" "}
          <span className="font-mono font-semibold text-foreground">
            {Math.round(score * 100)}%
          </span>
        </p>
      )}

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
          {t.speechSubmit}
        </button>
      </div>
    </div>
  );
}
