import type { Messages } from "@/i18n/messages";
import { fileProblem } from "./payments";

/** Says what is wrong with each file that can't be attached. */
export const fileProblems = (files: ReadonlyArray<File>, { payments }: Messages): ReadonlyArray<string> =>
  files.flatMap((file) => {
    const problem = fileProblem(file);
    if (problem === null) return [];
    return [problem === "type" ? payments.wrongType(file.name) : payments.tooBig(file.name)];
  });
