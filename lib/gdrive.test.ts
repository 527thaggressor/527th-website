import { test } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, createPrivateKey } from "node:crypto";
import { saKey } from "./gdrive.ts";

const pem = generateKeyPairSync("rsa", { modulusLength: 1024 }).privateKey.export({ type: "pkcs8", format: "pem" }).toString();
const ok = (k: string) => assert.doesNotThrow(() => createPrivateKey(saKey(k)));

test("the private key works however it was pasted", () => {
  ok(pem);                                              // real line breaks
  ok(pem.replace(/\n/g, "\\n"));                        // "\n" as in the JSON
  ok(`"${pem.replace(/\n/g, "\\n")}"`);                 // with the quotes
  ok(pem.replace(/\n/g, " "));                          // on one line with spaces
  ok(JSON.stringify({ type: "service_account", private_key: pem }));   // the whole JSON file
});
