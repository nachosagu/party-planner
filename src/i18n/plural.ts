export const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** For example "2 adults". Spanish and English share the same rule: only exactly one is singular. */
export const count = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;
