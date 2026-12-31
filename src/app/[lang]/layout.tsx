import type { Metadata } from "next";
import { Geist } from "next/font/google";
import type { ReactElement } from "react";
import { LanguageSwitch } from "@/components/language-switch";
import { QueryProvider } from "@/components/query-provider";
import { LanguageProvider } from "@/i18n/client";
import { LANGUAGES, type Language } from "@/i18n/config";
import { getLanguage, getMessages } from "@/i18n/server";
import "../globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const generateMetadata = async (): Promise<Metadata> => ({
  title: { default: "Party Planner", template: "%s | Party Planner" },
  description: (await getMessages()).common.site.description,
});

/** Addresses don't show the language: proxy.ts adds it to the path from the visitor's choice. */
export const generateStaticParams = (): { lang: Language }[] => LANGUAGES.map((lang) => ({ lang }));

export default async function RootLayout({ children }: LayoutProps<"/[lang]">): Promise<ReactElement> {
  const language = await getLanguage();
  return (
    <html lang={language} className={`${geistSans.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <LanguageProvider language={language}>
          <QueryProvider>
            <div className="flex flex-1 flex-col">{children}</div>
            <LanguageSwitch />
          </QueryProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
