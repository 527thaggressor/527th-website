// The Tacview chosen in "Importa Tacview" travels to the new event's page in memory
// (client navigation keeps it), where the normal after-mission flow reads it.
const pending = new Map<string, File>();
export const setPendingTacview = (id: string, f: File) => { pending.set(id, f); };
export const takePendingTacview = (id: string) => { const f = pending.get(id); pending.delete(id); return f; };
/** Tommy 11/12: the file waits until the mission page has really read it (e.g. after a detour through "Modifica"). */
export const peekPendingTacview = (id: string) => pending.get(id);
export const clearPendingTacview = (id: string, f: File) => { if (pending.get(id) === f) pending.delete(id); };
