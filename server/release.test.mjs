import { it, expect } from "vitest";
import { config } from "./config.mjs";
import { randomBytes } from "node:crypto";
import { createServer } from "node:net";
import { daemon } from "./scan.mjs";
const settings = {
  ORIGIN: "https://nour.test",
  DATABASE_URL: "postgresql://database/nour",
  NOUR_KEY: randomBytes(32).toString("hex"),
  BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
  CLAMD_HOST: "scanner",
  NODE_ENV: "production",
};
it("requires independent production secrets, HTTPS and separate storage", () => {
  expect(config(settings).demo).toBe(false);
  for (const patch of [
    { ORIGIN: "http://nour.test" },
    { ORIGIN: "https://nour.test/sub" },
    { NOUR_DEMO: "1" },
    { DATABASE_URL: "" },
    { NOUR_KEY: "" },
    { BETTER_AUTH_SECRET: settings.NOUR_KEY },
    { CLAMD_HOST: "" },
    { UPLOADS_ENABLED: "1" },
  ])
    expect(() => config({ ...settings, ...patch })).toThrow();
});
it("accepts only a complete clean response from the upload scanner", async () => {
  for (const reply of [
    "stream: OK",
    "stream: TEST FOUND",
    "stream: ERROR",
    "",
  ]) {
    const server = createServer((socket) =>
      socket.once("data", () => socket.end(reply ? reply + "\0" : "")),
    );
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    try {
      const result = daemon(
        Buffer.from("test"),
        "127.0.0.1",
        server.address().port,
      );
      if (reply === "stream: OK") await expect(result).resolves.toBeUndefined();
      else await expect(result).rejects.toThrow();
    } finally {
      server.close();
    }
  }
});
it("isolates the integration service from training and production", () => {
  expect(config({ NOUR_DEMO: "1", NOUR_TEST: "1" }).origin).toBe(
    "http://127.0.0.1:14281",
  );
  expect(() => config({ ...settings, NOUR_TEST: "1" })).toThrow();
});
it("rejects ambiguous upload switches and reused database secrets", () => {
  for (const patch of [
    { UPLOADS_ENABLED: "yes" },
    {
      DATABASE_URL: "postgresql://nour:" + settings.NOUR_KEY + "@database/nour",
    },
    {
      DATABASE_URL:
        "postgresql://nour:" + settings.BETTER_AUTH_SECRET + "@database/nour",
    },
  ])
    expect(() => config({ ...settings, ...patch })).toThrow();
});
