import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** The site's address, such as "https://example.com". Empty until the page is interactive, as the server doesn't know it. */
export const useOrigin = (): string =>
  useSyncExternalStore(
    subscribe,
    () => window.location.origin,
    () => "",
  );
