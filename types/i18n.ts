import type practiceTexts from "@/i18n/practice.json";

export type PracticeLanguage = keyof typeof practiceTexts;
export type PracticeText = (typeof practiceTexts)[PracticeLanguage];
