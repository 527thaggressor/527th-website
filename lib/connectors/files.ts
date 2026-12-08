import { driveReady, listDrive } from "../gdrive.ts";
import { ftpReady, listDir } from "../ftp.ts";
import { probe, type Connector } from "./types.ts";

// File stores for the Hangar. Files stay where they are (sizes are too big for
// the database); later the sync can keep an index of names in "files_index".
export const drive: Connector = {
  id: "drive", label: "Google Drive (cartella 527th)", kind: "files", env: ["GOOGLE_SA_EMAIL", "GOOGLE_SA_KEY", "DRIVE_FOLDER_ID"],
  fallback: "L'Hangar mostra solo i file dell'FTP", table: undefined,
  en: { label: "Google Drive (527th folder)", fallback: "The Hangar shows only the FTP files" },
  check: () => probe(async () => {
    if (!driveReady()) throw new Error("variabili mancanti");
    return `${(await listDrive(1)).length} file in cima alla cartella`;
  }),
};

export const ftp: Connector = {
  id: "ftp", label: "FTP hosting Aruba", kind: "files", env: ["FTP_HOST", "FTP_USER", "FTP_PASSWORD"], optional: ["FTP_PORT", "FTP_DIR", "FTP_SECURE"],
  fallback: "L'Hangar mostra solo i file del Drive; caricamento disattivato", table: undefined,
  en: { label: "Aruba FTP hosting", fallback: "The Hangar shows only the Drive files; uploads are off" },
  check: () => probe(async () => {
    if (!ftpReady()) throw new Error("variabili mancanti");
    return `${(await listDir("")).length} voci nella cartella principale`;
  }, 12000),
};
