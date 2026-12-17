import { test } from "node:test";
import assert from "node:assert/strict";
import { moveToDrive } from "./ftp-drive.ts";

test("moveToDrive rewrites only FTP files in the map, at any depth", () => {
  const map = { "Operazioni/Day 1/a.pdf": "ID1" };
  const data = { files: [{ id: "f", src: "ftp", path: "Operazioni/Day 1/a.pdf", name: "a.pdf" }, { id: "g", src: "ftp", path: "Operazioni/x.pdf" }],
    post: { tacview: { src: "ftp", path: "/Operazioni/Day 1/a.pdf" } }, other: "Operazioni/Day 1/a.pdf" };
  const { value, n } = moveToDrive(data, map) as { value: typeof data; n: number };
  assert.equal(n, 2);
  assert.deepEqual(value.files[0], { id: "f", src: "drive", path: "drive:ID1", name: "a.pdf" });
  assert.deepEqual(value.files[1], data.files[1]);
  assert.equal(value.post.tacview.path, "drive:ID1");
  assert.equal(value.other, "Operazioni/Day 1/a.pdf");
});
