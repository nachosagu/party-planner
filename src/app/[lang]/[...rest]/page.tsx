import { notFound } from "next/navigation";

/** Any address without a page, so it gets our own "not found" page in the right language. */
export default function UnknownPage(): never {
  notFound();
}
