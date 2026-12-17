import { test } from "node:test";
import assert from "node:assert/strict";
import { signedFtpLink, linkSig } from "./file-links.ts";

test("signed FTP link: path, expiry and signature that scarica.php checks", () => {
  process.env.FILE_LINK_SECRET = "prova";
  const now = Date.UTC(2026, 11, 17, 12, 0, 0);
  const url = new URL(signedFtpLink("Operazioni/Day 10/Briefing Day 10.pdf", true, now)!);
  assert.equal(url.origin + url.pathname, "https://www.527th.it/Website%20Hangar/scarica.php");
  const p = Buffer.from(url.searchParams.get("p")!, "base64url").toString("utf8");
  assert.equal(p, "Operazioni/Day 10/Briefing Day 10.pdf");
  const e = Number(url.searchParams.get("e"));
  assert.equal(e, now / 1000 + 600);
  assert.equal(url.searchParams.get("s"), linkSig("prova", p, e, true));
  assert.equal(signedFtpLink("../segreto.txt", false, now), null);
  delete process.env.FILE_LINK_SECRET;
  assert.equal(signedFtpLink("Operazioni/x.pdf"), null);
});
