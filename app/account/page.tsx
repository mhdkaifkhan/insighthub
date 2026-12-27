"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ThemeSwitch } from "@/components/ThemeSwitch";
import { Brand } from "@/components/Brand";
import { Field, Notice } from "@/components/Common";
import { api, type Account } from "@/lib/store";
export default function Page() {
  const router = useRouter();
  const [mode, setMode] = useState("Sign in"),
    [account, setAccount] = useState<Account | null>(null),
    [name, setName] = useState(""),
    [email, setEmail] = useState(""),
    [password, setPass] = useState(""),
    [token, setToken] = useState(""),
    [msg, setMsg] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    api("/api/account")
      .then(setAccount)
      .catch(() =>
        setAccount({
          user: null,
          email: false,
          google: false,
          available: false,
        }),
      );
    const t = new URLSearchParams(location.search).get("token");
    if (t) {
      setToken(t);
      setMode("Reset password");
      history.replaceState(null, "", "/account");
    }
  }, []);
  async function authenticateDevice(register: boolean) {
    setBusy(true);
    setMsg("");
    try {
      const { createAuthClient } = await import("better-auth/client");
      const { passkeyClient } = await import("@better-auth/passkey/client");
      const client = createAuthClient({ plugins: [passkeyClient()] });
      const result = register
        ? await client.passkey.addPasskey({ createSession: true })
        : await client.signIn.passkey();
      if (result.error || !(await api("/api/account")).user) throw Error();
      router.push("/studio");
    } catch {
      setMsg(
        "Passkey request failed or was cancelled. Check device support and try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    try {
      if (mode === "Sign in") {
        await api("/api/auth/sign-in/email", { email, password });
        router.push("/studio");
      } else if (mode === "Register") {
        await api("/api/auth/sign-up/email", {
          email,
          password,
          name,
          callbackURL: "/account",
        });
        setMsg(
          "Check your email for a verification link if this address is eligible.",
        );
      } else if (mode === "Recover access") {
        await api("/api/auth/request-password-reset", {
          email,
          redirectTo: location.origin + "/account",
        });
        setMsg(
          "If the address is registered, a recovery link will arrive by email.",
        );
      } else {
        await api("/api/auth/reset-password", { token, newPassword: password });
        setToken("");
        setMode("Sign in");
        setPass("");
        setMsg("Password updated. Sign in to continue.");
      }
    } catch {
      setMsg(
        mode === "Sign in"
          ? "Sign-in failed. Check your credentials and verify your email."
          : "Request unavailable. Check the details or try again later.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <header className="sitebar">
        <div className="wrap sitebarinner">
          <Brand />
          <ThemeSwitch />
          <Link className="textlink" href="/studio">
            Guest workspace ↗
          </Link>
        </div>
      </header>
      <main className="panel authcard stack">
        <span className="eyebrow">PERSONAL WORKSPACE</span>
        <h1>{mode}</h1>
        {!account ? (
          <Notice>Checking account services…</Notice>
        ) : account.user ? (
          <>
            <p>Signed in as {account.user.name}.</p>
            <Link className="btn primary" href="/studio">
              Open workspace
            </Link>
          </>
        ) : (
          <>
            {account.available && mode === "Sign in" && (
              <>
                <button
                  className="btn primary"
                  disabled={busy}
                  onClick={() => authenticateDevice(false)}
                >
                  Sign in with a passkey
                </button>
                <button
                  className="btn outline"
                  disabled={busy}
                  onClick={() => authenticateDevice(true)}
                >
                  Create a passkey account
                </button>
                <p className="muted">
                  Each new passkey creates a separate workspace. Keep your
                  passkey synced or backed up. Lost passkeys cannot be reset by
                  email.
                </p>
              </>
            )}
            {account.google && (
              <button
                className="btn outline"
                onClick={async () => {
                  try {
                    const r = await api("/api/auth/sign-in/social", {
                      provider: "google",
                      callbackURL: "/studio",
                    });
                    if (r.url) location.assign(r.url);
                  } catch {
                    setMsg("Google sign-in is unavailable.");
                  }
                }}
              >
                Continue with Google
              </button>
            )}
            {account.testingSender && (
              <Notice>
                Email is in testing. Only the Resend account address can receive
                verification and reset links. Use a passkey for a new workspace.
              </Notice>
            )}
            {account.email ? (
              <>
                <form className="stack" onSubmit={submit}>
                  {mode === "Register" && (
                    <Field label="Name">
                      <input
                        required
                        maxLength={100}
                        value={name}
                        autoComplete="name"
                        onChange={(e) => setName(e.target.value)}
                      />
                    </Field>
                  )}
                  {!token && (
                    <Field label="Email">
                      <input
                        required
                        type="email"
                        value={email}
                        autoComplete="email"
                        onChange={(e) => setEmail(e.target.value)}
                      />
                    </Field>
                  )}
                  {mode !== "Recover access" && (
                    <Field
                      label={
                        mode === "Sign in"
                          ? "Password"
                          : "Password (at least 12 characters)"
                      }
                    >
                      <input
                        required
                        type="password"
                        minLength={mode === "Sign in" ? 1 : 12}
                        maxLength={128}
                        autoComplete={
                          mode === "Sign in"
                            ? "current-password"
                            : "new-password"
                        }
                        value={password}
                        onChange={(e) => setPass(e.target.value)}
                      />
                    </Field>
                  )}
                  <button className="btn primary" disabled={busy}>
                    {busy ? "Working…" : mode}
                  </button>
                </form>
                <div className="actions">
                  {["Sign in", "Register", "Recover access"]
                    .filter((x) => x !== mode)
                    .map((x) => (
                      <button
                        className="btn outline"
                        key={x}
                        onClick={() => {
                          setMode(x);
                          setMsg("");
                          setToken("");
                          setPass("");
                        }}
                      >
                        {x}
                      </button>
                    ))}
                </div>
              </>
            ) : (
              <Notice>
                Email accounts become available when verified email delivery is
                configured.
              </Notice>
            )}
            {!account.google && !account.email && (
              <Link className="btn primary" href="/studio">
                Continue as guest
              </Link>
            )}
          </>
        )}
        {msg && <Notice>{msg}</Notice>}
        <p className="muted prose">
          <Link href="/privacy">Privacy</Link> ·{" "}
          <Link href="/terms">Terms</Link> ·{" "}
          <Link href="/contact">Support</Link>
        </p>
      </main>
    </>
  );
}
