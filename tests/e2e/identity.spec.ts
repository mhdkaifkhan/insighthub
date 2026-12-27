import { test, expect } from "@playwright/test";
test("Google redirect stays bound to the configured callback and blocks foreign origins", async ({
  request,
  baseURL,
}) => {
  const data = {
    provider: "google",
    callbackURL: "/studio",
    disableRedirect: true,
  };
  const post = (origin: string, body = data) =>
    request.post("/api/auth/sign-in/social", {
      headers: { origin },
      data: body,
    });
  const allowed = await post(baseURL!);
  expect(allowed.ok()).toBe(true);
  const target = new URL((await allowed.json()).url);
  expect(target.hostname).toBe("accounts.google.com");
  expect(target.searchParams.get("redirect_uri")).toBe(
    baseURL + "/api/auth/callback/google",
  );
  expect(target.searchParams.has("state")).toBe(true);
  expect((await post("https://foreign.example")).ok()).toBe(false);
  expect(
    (
      await post(baseURL!, { ...data, callbackURL: "https://foreign.example" })
    ).ok(),
  ).toBe(false);
});
test("invalid recovery token is rejected and an unknown mailbox has a generic response", async ({
  request,
  baseURL,
}) => {
  const headers = { origin: baseURL! };
  const r = await request.post("/api/auth/request-password-reset", {
    headers,
    data: { email: "no-user@example.test", redirectTo: baseURL + "/account" },
  });
  expect(r.ok()).toBeTruthy();
  expect(
    (
      await request.post("/api/auth/reset-password", {
        headers,
        data: { token: "invalid", newPassword: crypto.randomUUID() },
      })
    ).ok(),
  ).toBeFalsy();
});
