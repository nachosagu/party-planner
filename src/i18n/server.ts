import { lang } from "next/root-params";
import { toLanguage, type Language } from "./config";
import { messagesFor, type Messages } from "./messages";

/** The language of the page. Only for Server Components; Client Components use `useLanguage`. */
export const getLanguage = async (): Promise<Language> => toLanguage(await lang());

export const getMessages = async (): Promise<Messages> => messagesFor(await getLanguage());
