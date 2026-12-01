// Ribbon rack layout: at most `cols` ribbons per row, rows centred.
// Items come in precedence order (highest first). Every row below the top
// one is full; the top row holds what is left over (1..cols ribbons) and
// carries the highest awards.
export function rackRows<T>(items: readonly T[], cols = 3): T[][] {
  if (!items.length) return [];
  const top = items.length % cols || cols;
  const rows: T[][] = [items.slice(0, top)];
  for (let i = top; i < items.length; i += cols) rows.push(items.slice(i, i + cols));
  return rows;
}
