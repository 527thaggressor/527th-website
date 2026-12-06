// Discord signs every interaction with the app's Ed25519 key (hex): checked
// with Node's crypto, no extra library.
import { createPublicKey, verify } from "node:crypto";

const SPKI = Buffer.from("302a300506032b6570032100", "hex");

export function validSignature(body: string, sig: string, ts: string, keyHex: string): boolean {
  try {
    const key = createPublicKey({ key: Buffer.concat([SPKI, Buffer.from(keyHex, "hex")]), format: "der", type: "spki" });
    return verify(null, Buffer.from(ts + body), key, Buffer.from(sig, "hex"));
  } catch { return false; }
}
