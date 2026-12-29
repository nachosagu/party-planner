"use client";

import { createContext, useContext, type ReactElement, type ReactNode } from "react";
import type { Language } from "./config";
import { messagesFor, type Messages } from "./messages";

const LanguageContext = createContext<Language>("es");

interface LanguageProviderProps {
  readonly language: Language;
  readonly children: ReactNode;
}

export function LanguageProvider({ language, children }: LanguageProviderProps): ReactElement {
  return <LanguageContext value={language}>{children}</LanguageContext>;
}

export const useLanguage = (): Language => useContext(LanguageContext);
export const useMessages = (): Messages => messagesFor(useLanguage());
