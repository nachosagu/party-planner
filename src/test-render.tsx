import { render } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { LanguageProvider } from "@/i18n/client";

/** Renders in English. Without this, components are in Spanish. */
export const renderInEnglish = (ui: ReactElement): ReturnType<typeof render> =>
  render(ui, {
    wrapper: ({ children }: { children: ReactNode }) => <LanguageProvider language="en">{children}</LanguageProvider>,
  });
