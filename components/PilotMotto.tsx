"use client";

// Roster card: the red quote mark. On a phone it opens and closes the pilot's
// quote (class "open" on the card), while the rest of the card still opens the
// pilot page; on a computer the quote shows on hover (Tommy, 11/12/2026).
export function MottoButton({ label }: { label: string }) {
  const flip = (el: HTMLElement) => {
    const card = el.closest(".pc");
    const open = !card?.classList.contains("open");
    card?.classList.toggle("open", open);
    el.setAttribute("aria-expanded", String(open));
  };
  return (
    <span
      role="button" tabIndex={0} aria-label={label} aria-expanded="false" className="mtq"
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); flip(e.currentTarget); }}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); flip(e.currentTarget); } }}
    >“</span>
  );
}
