import { test } from "node:test";
import assert from "node:assert/strict";
import { discordWrites, writesDiscord, guardDiscord } from "./discord-guard.ts";

test("only Vercel or the explicit switch may write", () => {
  assert.equal(discordWrites({ VERCEL: "1" }), true);
  assert.equal(discordWrites({ DISCORD_LOCAL_SEND: "1" }), true);
  assert.equal(discordWrites({ NODE_ENV: "production", SITE_URL: "http://localhost:3000" }), false);
});

test("writes are POST/PATCH/PUT/DELETE to the Discord API, reads go through", () => {
  assert.equal(writesDiscord("https://discord.com/api/v10/channels/1/messages", "POST"), true);
  assert.equal(writesDiscord("https://discord.com/api/v10/channels/1/messages/2", "DELETE"), true);
  assert.equal(writesDiscord("https://discord.com/api/v10/guilds/1/members"), false);
  assert.equal(writesDiscord("https://example.com/api/x", "POST"), false);
});

test("locally a write never leaves", async () => {
  const before = globalThis.fetch;
  let called = false;
  globalThis.fetch = (async () => { called = true; return new Response("{}"); }) as typeof fetch;
  guardDiscord({});
  const r = await fetch("https://discord.com/api/v10/users/@me/channels", { method: "POST", body: "{}" });
  assert.equal(r.status, 403);
  assert.equal(called, false);
  await fetch("https://discord.com/api/v10/users/@me");
  assert.equal(called, true);
  globalThis.fetch = before;
});
