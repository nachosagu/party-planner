import type { ReactElement, ReactNode } from "react";

interface FoldSectionProps {
  readonly heading: string;
  readonly summary: string;
  /** Empty sections start folded, so a new party isn't a wall of empty lists. */
  readonly isEmpty: boolean;
  readonly children: ReactNode;
}

export function FoldSection({ heading, summary, isEmpty, children }: FoldSectionProps): ReactElement {
  return (
    <details open={!isEmpty} className="border-t border-line pt-3">
      <summary className="min-h-11 cursor-pointer py-2">
        <h2 className="inline text-xl font-semibold">{heading}</h2>
        <span className="ml-2 text-sm text-muted">{summary}</span>
      </summary>
      {children}
    </details>
  );
}
