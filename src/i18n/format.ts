/** Remplace les {jetons} d'un texte traduit : fill("Course {ref}", { ref: "MBC-1" }). */
export const fill = (text: string, vars: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (_, key: string) => String(vars[key] ?? ""));
