import { revalidatePath } from "next/cache";
import { LANGS } from "./i18n.ts";

// After a change to one event (sign-up, answer, edit, publish, delete): only the pages that show
// events are refreshed, in both languages. Before, revalidatePath("/", "layout") marked every page of
// the site as stale, so the next visit rebuilt each one (Vercel ISR Writes at 75%, 18/12/2026).
const PAGES = ["/[lang]", "/[lang]/operazioni", "/[lang]/operazioni/intel", "/[lang]/zona/[page]"];

export function revalidateEvent(id: string) {
  for (const lang of LANGS) revalidatePath(`/${lang}/operazioni/${id}`);
  for (const p of PAGES) revalidatePath(p, "page");
}
