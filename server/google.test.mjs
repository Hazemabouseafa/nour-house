import { expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import {
  googleSettings,
  googleOptions,
  googleProfile,
  googleStart,
  googleLink,
  redirectOptions,
  beginGoogle,
  duringGoogleCallback,
  googleCallback,
} from "./google.mjs";

const origin = "https://nourhousee.com";
const id = "web-test.apps.googleusercontent.com";
const credentials = { clientId: id, clientSecret: randomUUID() };

it("leaves password sign-in available when Google is missing or misconfigured", () => {
  const warn = vi.fn();
  expect(googleSettings({}, warn)).toBeNull();
  expect(googleOptions(null, origin)).toEqual({});
  expect(warn).not.toHaveBeenCalled();
  for (const env of [
    { GOOGLE_CLIENT_ID: id },
    { GOOGLE_CLIENT_SECRET: credentials.clientSecret },
    {
      GOOGLE_CLIENT_ID: "invalid",
      GOOGLE_CLIENT_SECRET: credentials.clientSecret,
    },
  ])
    expect(googleSettings(env, warn)).toBeNull();
  expect(warn).toHaveBeenCalledTimes(3);
  expect(JSON.stringify(warn.mock.calls)).not.toContain(
    credentials.clientSecret,
  );
  expect(
    googleSettings({
      GOOGLE_CLIENT_ID: " " + id,
      GOOGLE_CLIENT_SECRET: credentials.clientSecret,
    }),
  ).toEqual(credentials);
});
it("returns to the configured site and limits property references to a single identifier", () => {
  expect(origin + googleCallback).toBe(
    "https://nourhousee.com/api/auth/callback/google",
  );
  const target = redirectOptions(origin, false, "NH-120");
  expect(target.callbackURL).toBe(origin + "/page/home?google=ok&unit=NH-120");
  expect(target.errorCallbackURL).toBe(
    origin + "/page/login?google=error&unit=NH-120",
  );
  expect(redirectOptions(origin, true).callbackURL).toBe(
    origin + "/page/profile?google=linked",
  );
  expect(googleStart.safeParse({ unit: "//another.invalid" }).success).toBe(
    false,
  );
  expect(googleStart.safeParse({ callbackURL: origin }).success).toBe(false);
  expect(googleLink.safeParse({ password: "" }).success).toBe(false);
});
it("only accepts a name, Egyptian mobile and public account type when completing Google signup", () => {
  const fields = {
    name: "نور علي",
    signupKind: "owner",
    pendingPhone: "٠١٠١٢٣٤٥٦٧٨",
  };
  expect(googleProfile.parse(fields).pendingPhone).toBe("+201012345678");
  expect(
    googleProfile.safeParse({ ...fields, signupKind: "buyer" }).success,
  ).toBe(true);
  for (const change of [
    { signupKind: "admin" },
    { signupKind: "staff" },
    { pendingPhone: "010" },
    { email: "other@example.com" },
    { permissions: ["staff"] },
  ])
    expect(googleProfile.safeParse({ ...fields, ...change }).success).toBe(
      false,
    );
});
it("requires the Google email to be verified and forbids implicit linking", () => {
  const options = googleOptions(credentials, origin);
  expect(options.account.accountLinking).toMatchObject({
    disableImplicitLinking: true,
    allowDifferentEmails: false,
  });
  const { mapProfileToUser: map, getAccountFields: verify } =
    options.socialProviders.google;
  expect(() =>
    verify({}, { email: "user@example.test", emailVerified: false }),
  ).toThrow();
  expect(
    verify({}, { email: "user@example.test", emailVerified: true }),
  ).toEqual({});
  expect(
    map({ email: "user@example.test", email_verified: true, name: " Name " }),
  ).toEqual({ name: "Name", image: null });
});
it("never begins a link when password confirmation fails", async () => {
  const linkSocialAccount = vi.fn();
  const auth = {
    api: {
      linkSocialAccount,
      verifyPassword: async () => new Response(null, { status: 401 }),
    },
  };
  await expect(
    beginGoogle({
      origin,
      auth,
      headers: new Headers(),
      link: true,
      password: "incorrect",
    }),
  ).rejects.toThrow();
  expect(linkSocialAccount).not.toHaveBeenCalled();
});
it("requires a Google destination and a state cookie before leaving the site", async () => {
  const begin = (url, headers) =>
    beginGoogle({
      origin,
      headers: new Headers(),
      auth: {
        api: { signInSocial: async () => Response.json({ url }, { headers }) },
      },
    });
  const target = "https://accounts.google.com/o/oauth2/v2/auth";
  const cookie = { "set-cookie": "state=test; HttpOnly; Secure" };
  await expect(begin(target, {})).rejects.toThrow();
  await expect(begin("https://example.test", cookie)).rejects.toThrow();
  await expect(begin(target, cookie)).resolves.toEqual({
    url: target,
    cookies: [cookie["set-cookie"]],
  });
});
it("drops Google access grants while preserving the account identity and password records", async () => {
  const before = googleOptions(credentials, origin).databaseHooks.account.create
    .before;
  const record = {
    providerId: "google",
    accountId: "user",
    accessToken: "test",
    refreshToken: "test",
    idToken: "test",
  };
  expect((await before(record)).data).toMatchObject({
    accountId: "user",
    accessToken: null,
    idToken: null,
    refreshToken: null,
  });
  expect(await before({ providerId: "credential" })).toBeUndefined();
});
it("blocks Google sessions for a user with two factors while keeping password login available", async () => {
  const before = googleOptions(credentials, origin, async (id) => id === "totp")
    .databaseHooks.session.create.before;
  await expect(
    duringGoogleCallback.run(true, () => before({ userId: "totp" })),
  ).rejects.toThrow();
  await expect(
    before({ userId: "totp" }, { path: "/callback/google" }),
  ).rejects.toThrow();
  await expect(
    before({ userId: "totp" }, { path: "/sign-in/email" }),
  ).resolves.toBeUndefined();
  await expect(
    duringGoogleCallback.run(true, () => before({ userId: "buyer" })),
  ).resolves.toBeUndefined();
});
