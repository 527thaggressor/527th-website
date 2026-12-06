// Testing (era "Laboratorio"): prove riservate a chi le decide (Tommy, 6/12/2026: "una sezione accessibile solo a me";
// poi "più che laboratorio la chiamerei testing, e quando non c'è niente la lascio vuota").
// Discord id separati da virgole in LAB_USERS; senza la variabile solo ienatom.
export const labUsers = () => (process.env.LAB_USERS ?? "695641692111503461").split(",").map((x) => x.trim()).filter(Boolean);
export const canLab = (id: string | undefined | null) => !!id && labUsers().includes(id);
