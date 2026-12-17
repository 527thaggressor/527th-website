import { test } from "node:test";
import assert from "node:assert/strict";
import { rankSteps } from "./promotion.ts";

test("a cadet promoted to Aggressor gets today's date; cadets lose theirs", () => {
  const rows = [{ key: "d:1", id: "1", since: "" }, { key: "d:2", id: "2", since: "2026-10-03" }, { key: "d:3", id: "3", since: "2024-01-01" }];
  const { steps, hist } = rankSteps({ "1": "cadet", "3": "aggressor", "4": "cadet" }, { "1": "aggressor", "2": "cadet", "3": "aggressor", "4": "warrant" }, rows, {}, "2026-12-17");
  assert.deepEqual(steps, [
    { kind: "since", id: "1", key: "d:1", since: "2026-12-17", why: "new" },
    { kind: "cadet", id: "2", key: "d:2", was: "2026-10-03" },
    { kind: "since", id: "4", key: null, since: "2026-12-17", why: "new" },
  ]);
  assert.equal(hist["1"].check, false);
});

test("first run only remembers the levels (cadets still lose their date)", () => {
  const { steps } = rankSteps(null, { "1": "aggressor", "2": "cadet" }, [{ key: "d:2", id: "2", since: "2026-10-03" }], {}, "2026-12-17");
  assert.deepEqual(steps, [{ kind: "cadet", id: "2", key: "d:2", was: "2026-10-03" }]);
});

test("someone already Aggressor with a date is left alone", () => {
  assert.deepEqual(rankSteps({ "1": "aggressor" }, { "1": "officer" }, [{ key: "d:1", id: "1", since: "2020-12-01" }], {}, "2026-12-17").steps, []);
});

test("role taken and given again: the first date stands, to be checked", () => {
  let h = rankSteps({ "1": "cadet" }, { "1": "aggressor" }, [{ key: "d:1", id: "1", since: "" }], {}, "2026-12-17").hist;
  const off = rankSteps({ "1": "aggressor" }, { "1": "cadet" }, [{ key: "d:1", id: "1", since: "2026-12-17" }], h, "2026-12-18");
  assert.deepEqual(off.steps, [{ kind: "cadet", id: "1", key: "d:1", was: "2026-12-17" }]);
  assert.equal(off.hist["1"].check, true);
  h = off.hist;
  const back = rankSteps({ "1": "cadet" }, { "1": "aggressor" }, [{ key: "d:1", id: "1", since: "" }], h, "2027-01-10");
  assert.deepEqual(back.steps, [{ kind: "since", id: "1", key: "d:1", since: "2026-12-17", why: "back" }]);
  assert.deepEqual(back.hist["1"].moves.map((m) => `${m.at}:${m.on}`), ["2026-12-17:true", "2026-12-18:false", "2027-01-10:true"]);
});
