"use client";

import { useState, type FormEvent } from "react";

interface TypeCheck {
  readonly showTypeError: boolean;
  /** Stops a form with a `TypeInput` from being sent before a type is chosen or proposed. */
  readonly checkType: (event: FormEvent<HTMLFormElement>) => void;
}

export function useTypeCheck(): TypeCheck {
  const [showTypeError, setShowTypeError] = useState(false);
  return {
    showTypeError,
    checkType(event) {
      const form = new FormData(event.currentTarget);
      if (form.get("type_id") || form.get("proposed_type")) return;
      event.preventDefault();
      setShowTypeError(true);
    },
  };
}
