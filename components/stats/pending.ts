// The Tacview chosen in "Importa Tacview" travels to the new event's page in memory
// (client navigation keeps it), where the normal after-mission flow reads it.
const pending = new Map<string, File>();
export const setPendingTacview = (id: string, f: File) => { pending.set(id, f); };
export const takePendingTacview = (id: string) => { const f = pending.get(id); pending.delete(id); return f; };
