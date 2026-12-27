import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  appendFileSync,
} from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { Pool } from "pg";
import { passkey } from "@better-auth/passkey";
import { betterAuth } from "better-auth";
import { hash, verify, Algorithm } from "@node-rs/argon2";

export const origin = process.env.BETTER_AUTH_URL || "http://localhost:3000";
const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(
  new URL(origin).hostname,
);
const local =
  loopback &&
  !process.env.VERCEL &&
  (process.env.NODE_ENV !== "production" ||
    process.env.INSIGHTHUB_LOCAL === "1");
export const available =
  Boolean(
    process.env.DATABASE_URL &&
    process.env.BETTER_AUTH_SECRET &&
    process.env.BETTER_AUTH_URL &&
    new URL(origin).protocol === "https:",
  ) || local;
const testMail = local && process.env.INSIGHTHUB_TEST_MAIL === "1";
export const emailEnabled =
  Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM) || testMail;
export const testingSender =
  !testMail && /@resend\.dev>?$/i.test(process.env.EMAIL_FROM?.trim() ?? "");
export const googleEnabled = Boolean(
  process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET,
);
const dir = path.resolve(".local", testMail ? "test" : "studio");
let instance;
export function platform() {
  if (!available) throw Error("Account services are unconfigured.");
  if (instance) return instance;
  const postgres = Boolean(process.env.DATABASE_URL);
  if (!postgres) mkdirSync(dir, { recursive: true });
  let secret = process.env.BETTER_AUTH_SECRET;
  if (!secret && local) {
    mkdirSync(dir, { recursive: true });
    const key = path.join(dir, "session.key");
    try {
      writeFileSync(key, randomBytes(48).toString("base64url"), {
        flag: "wx",
        mode: 0o600,
      });
    } catch (e) {
      if (e.code !== "EEXIST") throw e;
    }
    secret = readFileSync(key, "utf8");
  }
  const db = postgres
    ? new Pool({
        connectionString: process.env.DATABASE_URL,
        ssl: process.env.SUPABASE_DB_CA
          ? { ca: process.env.SUPABASE_DB_CA, rejectUnauthorized: true }
          : undefined,
        max: 3,
        connectionTimeoutMillis: 5000,
        onConnect: async (client) => {
          await client.query(
            "SET search_path TO insighthub; SET statement_timeout TO 5000",
          );
        },
      })
    : new DatabaseSync(path.join(dir, "data.sqlite"));
  if (!postgres)
    db.exec(
      "PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000",
    );
  async function query(sql, args = []) {
    if (postgres) {
      let n = 0;
      return (
        await db.query(
          sql.replaceAll("?", () => "$" + ++n),
          args,
        )
      ).rows;
    }
    return db.prepare(sql).all(...args);
  }
  async function mail(to, subject, url) {
    if (to.endsWith("@passkey.invalid")) return;
    if (testMail) {
      appendFileSync(
        path.join(dir, "mail.ndjson"),
        JSON.stringify({ to, subject, url }) + "\n",
        { mode: 0o600 },
      );
      return;
    }
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(8000),
      headers: {
        Authorization: "Bearer " + process.env.RESEND_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM,
        to,
        subject,
        text: subject + "\n\n" + url,
      }),
    });
    if (!response.ok) throw Error("Email delivery unavailable.");
  }
  const auth = betterAuth({
    appName: "InsightHub",
    baseURL: origin,
    secret,
    database: db,
    plugins: [
      passkey({
        rpID: new URL(origin).hostname,
        rpName: "InsightHub",
        origin: new URL(origin).origin,
        authenticatorSelection: {
          userVerification: "required",
          residentKey: "required",
        },
        registration: {
          requireSession: false,
          resolveUser() {
            const id = randomBytes(24).toString("hex");
            return { id, name: "Workspace " + id.slice(0, 8) };
          },
          async afterVerification({ ctx, user }) {
            if (!/^[a-f0-9]{48}$/.test(user.id) || !ctx.body.createSession)
              throw Error("New accounts only");
            const account = await ctx.context.internalAdapter.createUser({
              name: user.name,
              email: user.id + "@passkey.invalid",
              emailVerified: false,
            });
            return { userId: account.id };
          },
        },
      }),
    ],
    trustedOrigins: [origin],
    logger: { disabled: true },
    telemetry: { enabled: false },
    advanced: {
      useSecureCookies: !local,
      ipAddress: {
        ipAddressHeaders: process.env.VERCEL ? ["x-vercel-forwarded-for"] : [],
      },
    },
    account: {
      accountLinking: {
        allowDifferentEmails: false,
        disableImplicitLinking: true,
      },
    },
    emailAndPassword: {
      resetPasswordTokenExpiresIn: 1800,
      enabled: emailEnabled,
      requireEmailVerification: true,
      minPasswordLength: 12,
      revokeSessionsOnPasswordReset: true,
      password: {
        hash: (p) =>
          hash(p, {
            algorithm: Algorithm.Argon2id,
            memoryCost: 19456,
            timeCost: 2,
            parallelism: 1,
          }),
        verify: ({ hash: stored, password }) => verify(stored, password),
      },
      sendResetPassword: async ({ user, url }) =>
        mail(user.email, "Reset your InsightHub password", url),
    },
    emailVerification: {
      expiresIn: 3600,
      sendOnSignUp: true,
      autoSignInAfterVerification: false,
      sendVerificationEmail: async ({ user, url }) =>
        mail(user.email, "Verify your InsightHub email", url),
    },
    socialProviders: googleEnabled
      ? {
          google: {
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
          },
        }
      : {},
    user: { deleteUser: { enabled: true } },
    session: { expiresIn: 604800, updateAge: 86400 },
    rateLimit: {
      enabled: true,
      storage: "database",
      window: 60,
      max: 75,
      customRules: {
        "/sign-up/email": { window: 60, max: 5 },
        "/request-password-reset": { window: 60, max: 3 },
        "/send-verification-email": { window: 60, max: 3 },
        "/passkey/generate-register-options": { window: 60, max: 10 },
      },
    },
  });
  instance = { db, query, auth, postgres };
  return instance;
}
