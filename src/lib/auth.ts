import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError, createAuthMiddleware, getSessionFromCtx } from "better-auth/api";
import { db } from "./db";
import { sendMail } from "./mail";
import { settings } from "./settings";
import { orvaEvent, methodOf, headerIp } from "./orva-events";
export const auth = betterAuth({
  appName: "Lamariva",
  baseURL: process.env.APP_URL ?? "http://localhost:3035",
  secret: process.env.AUTH_SECRET,
  database: prismaAdapter(db, { provider: "postgresql" }),
  advanced: {
    database: { generateId: "uuid" },
    useSecureCookies: process.env.APP_URL?.startsWith("https://"),
    ipAddress: { ipAddressHeaders: ["x-real-ip"] },
  },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 12,
    maxPasswordLength: 128,
    requireEmailVerification: true,
    autoSignIn: false,
  },
  emailVerification: {
    sendOnSignUp: true,
    sendOnSignIn: true,
    expiresIn: 3600,
    autoSignInAfterVerification: false,
    sendVerificationEmail: async ({ user, url }) => {
      await sendMail(
        user.email,
        (await settings()).verificationSubject,
        `Verifikasi alamat email Anda:\n${url}\n\nAbaikan jika Anda tidak mendaftar.`,
      );
    },
  },
  socialProviders:
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
      ? {
          google: {
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
            requireEmailVerification: true,
          },
        }
      : {},
  account: {
    // Google confirms the email address, and local accounts must verify theirs,
    // so a Google sign-in may link to the existing account with that email
    // (needed for accounts first created through the former Febro Space login).
    accountLinking: {
      enabled: true,
      trustedProviders: ["google"],
      disableImplicitLinking: false,
      allowDifferentEmails: false,
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
    cookieCache: { enabled: false },
  },
  user: {
    additionalFields: {
      role: { type: "string", defaultValue: "USER", input: false },
      suspended: { type: "boolean", defaultValue: false, input: false },
    },
    deleteUser: { enabled: false },
  },
  rateLimit: {
    enabled: true,
    window: 60,
    max: 50,
    customRules: {
      "/sign-in/email": { window: 60, max: 8 },
      "/sign-up/email": { window: 60, max: 4 },
      "/send-verification-email": { window: 60, max: 3 },
    },
  },
  hooks: {
    // Failed sign-ins and sign-outs for the ORVA activity log.
    after: createAuthMiddleware(async (ctx) => {
      const returned = ctx.context.returned as { statusCode?: number; status?: string } | undefined;
      const failed = returned instanceof APIError || (returned && typeof returned === "object" && "statusCode" in returned && Number(returned.statusCode) >= 400);
      const headers = ctx.request?.headers ?? ctx.headers;
      if (ctx.path === "/sign-in/email" && failed)
        orvaEvent({ kind: "login_failed", email: String(ctx.body?.email ?? "").slice(0, 254), method: "email", ip: headerIp(headers), userAgent: headers?.get("user-agent"), detail: String((returned as APIError)?.message ?? "").slice(0, 120) });
    }),
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path === "/sign-out") {
        const current = await getSessionFromCtx(ctx).catch(() => null);
        const h = ctx.request?.headers ?? ctx.headers;
        if (current) orvaEvent({ kind: "logout", userId: current.user.id, email: current.user.email, name: current.user.name, ip: headerIp(h), userAgent: h?.get("user-agent") });
      }
      // Lamariva signs in with Google only (decided 2026-12-12).
      if (ctx.path === "/sign-in/email" || ctx.path === "/sign-up/email")
        throw new APIError("FORBIDDEN", { message: "Gunakan Masuk dengan Google." });
      if (ctx.path === "/sign-up/email" && ctx.body?.consent !== true)
        throw new APIError("BAD_REQUEST", {
          message: "Persetujuan Terms dan Privacy diperlukan.",
        });
      if (
        ctx.path === "/sign-in/social" &&
        ctx.body?.provider === "google" &&
        !(await settings()).google
      )
        throw new APIError("FORBIDDEN", {
          message: "Google login is disabled.",
        });
    }),
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          if (!(await settings()).registrations)
            throw new APIError("FORBIDDEN", {
              message: "Registration is closed.",
            });
          return { data: { ...user, consentAt: new Date() } };
        },
        after: async (user, ctx) => {
          const h = ctx?.request?.headers ?? ctx?.headers;
          orvaEvent({ kind: "signup", userId: user.id, email: user.email, name: user.name, method: methodOf(ctx?.path), ip: headerIp(h), userAgent: h?.get("user-agent") });
        },
      },
    },
    session: {
      create: {
        before: async (session) => {
          const u = await db.user.findUnique({ where: { id: session.userId } });
          if (u?.suspended)
            throw new APIError("FORBIDDEN", { message: "Account suspended." });
          return { data: session };
        },
        after: async (session, ctx) => {
          const u = await db.user.findUnique({ where: { id: session.userId } });
          orvaEvent({ kind: "login", userId: session.userId, email: u?.email, name: u?.name, method: methodOf(ctx?.path), ip: session.ipAddress, userAgent: session.userAgent });
        },
      },
    },
  },
});
