import { AsyncLocalStorage } from "node:async_hooks";
import { APIError } from "better-auth/api";
import { z } from "zod";
import { mobile } from "./mobile.mjs";

export const googleCallback = "/api/auth/callback/google";
export const duringGoogleCallback = new AsyncLocalStorage();
export function googleSettings(env, warn = console.warn) {
  const clientId = env.GOOGLE_CLIENT_ID?.trim(),
    clientSecret = env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId && !clientSecret) return null;
  if (
    !/^[\w-]+\.apps\.googleusercontent\.com$/.test(clientId || "") ||
    !clientSecret ||
    clientSecret.length < 16 ||
    /\s/.test(clientSecret)
  ) {
    warn(
      "Google sign-in disabled. Check GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.",
    );
    return null;
  }
  return { clientId, clientSecret };
}

export const googleProfile = z
  .object({
    name: z.string().trim().min(2).max(80),
    signupKind: z.enum(["owner", "buyer"]),
    pendingPhone: z.string().transform(mobile).refine(Boolean),
  })
  .strict();

export function googleOptions(credentials, origin, isMfa) {
  if (!credentials) return {};
  return {
    socialProviders: {
      google: {
        ...credentials,
        prompt: "select_account",
        includeGrantedScopes: false,
        // Better Auth translates errors here into the original flow's error URL
        // before creating or linking an account.
        getAccountFields(_tokens, profile) {
          if (profile.emailVerified !== true || !profile.email)
            throw new APIError("FORBIDDEN", {
              code: "google_email",
              message: "Google email is not verified",
            });
          return {};
        },
        mapProfileToUser(profile) {
          return {
            name: String(profile.name || "")
              .trim()
              .slice(0, 80),
            image: null,
          };
        },
      },
    },
    account: {
      updateAccountOnSignIn: false,
      storeAccountCookie: false,
      storeStateStrategy: "database",
      accountLinking: {
        enabled: true,
        disableImplicitLinking: true,
        allowDifferentEmails: false,
      },
    },
    onAPIError: { errorURL: origin + "/page/login?google=error" },
    databaseHooks: {
      // We use Google solely to sign in. Do not keep grants to Google APIs.
      account: {
        create: {
          before: async (account) => {
            if (account.providerId !== "google") return;
            return {
              data: {
                ...account,
                accessToken: null,
                idToken: null,
                refreshToken: null,
                accessTokenExpiresAt: null,
                refreshTokenExpiresAt: null,
              },
            };
          },
        },
      },
      // The password flow handles TOTP; an OAuth session must never replace it.
      session: {
        create: {
          before: async (session, ctx) => {
            if (
              (duringGoogleCallback.getStore() ||
                ctx?.path?.startsWith("/callback/")) &&
              (await isMfa(session.userId))
            ) {
              throw new APIError("FORBIDDEN", {
                code: "google_requires_mfa",
                message: "Use password and two-factor authentication",
              });
            }
          },
        },
      },
    },
  };
}
const unit = z
  .string()
  .regex(/^[A-Za-z0-9_-]{1,96}$/)
  .optional();
export const googleStart = z.object({ unit }).strict();
export const googleLink = z
  .object({ password: z.string().min(1).max(128) })
  .strict();
export function redirectOptions(origin, link, id) {
  const destination = new URL(link ? "/page/profile" : "/page/home", origin);
  const failure = new URL(link ? "/page/profile" : "/page/login", origin);
  destination.searchParams.set("google", link ? "linked" : "ok");
  failure.searchParams.set("google", "error");
  if (!link && id) {
    destination.searchParams.set("unit", unit.parse(id));
    failure.searchParams.set("unit", id);
  }
  return {
    provider: "google",
    disableRedirect: true,
    callbackURL: destination.href,
    errorCallbackURL: failure.href,
  };
}
export async function beginGoogle({
  origin,
  auth,
  headers,
  link,
  id,
  password,
}) {
  if (link) {
    const result = await auth.api.verifyPassword({
      body: { password },
      headers,
      asResponse: true,
    });
    if (!result.ok)
      throw Error("راجع كلمة المرور أو سجّل الدخول من جديد قبل الربط.");
  }
  const endpoint = link ? auth.api.linkSocialAccount : auth.api.signInSocial;
  const r = await endpoint({
    headers,
    body: redirectOptions(origin, link, id),
    asResponse: true,
  });
  if (!r.ok)
    throw Error("تعذّر بدء الاتصال بجوجل. سجّل الدخول من جديد أو حاول لاحقًا.");
  const { url } = await r.json(),
    cookies = r.headers.getSetCookie();
  if (
    !url ||
    !cookies.length ||
    new URL(url).origin !== "https://accounts.google.com"
  )
    throw Error("تعذّر فتح صفحة Google.");
  return { url, cookies };
}
