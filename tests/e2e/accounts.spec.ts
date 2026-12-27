import {
  test,
  expect,
  request,
  type APIRequestContext,
} from "@playwright/test";
import { readFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
test.setTimeout(90000);
const base = "http://localhost:3137",
  password = () => randomBytes(20).toString("base64url");
async function inbox(email: string, subject: string) {
  const lines = (await readFile(".local/test/mail.ndjson", "utf8"))
    .trim()
    .split("\n")
    .map((l) => JSON.parse(l));
  return lines
    .filter((m) => m.to === email && m.subject.includes(subject))
    .at(-1)?.url as string;
}
async function verified() {
  const client = await request.newContext({
      baseURL: base,
      extraHTTPHeaders: { origin: base },
    }),
    email = "fixture-" + crypto.randomUUID() + "@example.test",
    pass = password();
  expect(
    (
      await client.post("/api/auth/sign-up/email", {
        data: { name: "Synthetic fixture", email, password: pass },
      })
    ).ok(),
  ).toBeTruthy();
  expect(
    (
      await client.post("/api/auth/sign-in/email", {
        data: { email, password: pass },
      })
    ).ok(),
  ).toBeFalsy();
  const link = await inbox(email, "Verify");
  expect(new URL(link).origin).toBe(base);
  await client.get(link, { maxRedirects: 0 });
  const signIn = () =>
    client.post("/api/auth/sign-in/email", { data: { email, password: pass } });
  let response = await signIn();
  if (response.status() === 429) {
    const seconds = Number(response.headers()["x-retry-after"] ?? 11);
    await new Promise((resolve) => setTimeout(resolve, (seconds + 1) * 1000));
    response = await signIn();
  }
  expect(response.status()).toBe(200);
  return { client, email, pass };
}
test("verified accounts own private datasets and revocable snapshots", async () => {
  const a = await verified(),
    b = await verified();
  const post = (c: APIRequestContext, data: object) =>
    c.post("/api/library", { data });
  const payload = {
    op: "save",
    name: "Fixture",
    data: {
      original: {
        columns: ["City", "Private field"],
        rows: [
          ["East", "hidden"],
          ["East", "hidden"],
          ["East", "hidden"],
        ],
      },
      steps: [],
    },
  };
  const saved = await post(a.client, payload);
  expect(saved.status()).toBe(200);
  const { id } = await saved.json();
  expect((await b.client.get("/api/library?id=" + id)).status()).toBe(404);
  expect((await post(b.client, { op: "delete", id })).status()).toBe(404);
  expect((await b.client.get("/api/library?admin=1")).status()).toBe(403);
  expect(
    (
      await a.client.post("/api/library", {
        data: payload,
        headers: { origin: "https://example.test" },
      })
    ).status(),
  ).toBe(403);
  const shared = await post(a.client, {
    op: "share",
    version: 1,
    id,
    title: "Count preview",
    col: 0,
  });
  expect(shared.ok()).toBeTruthy();
  const { token } = await shared.json();
  const guest = await request.newContext({ baseURL: base });
  expect((await guest.get("/api/library")).status()).toBe(401);
  const view = await guest.get("/shared/" + token);
  expect(view.status()).toBe(200);
  expect(await view.text()).toContain("Count preview");
  expect(await view.text()).not.toContain("Private field");
  expect((await post(b.client, { op: "revoke", id: token })).status()).toBe(
    404,
  );
  expect((await post(a.client, { op: "revoke", id: token })).ok()).toBeTruthy();
  expect((await guest.get("/shared/" + token)).status()).toBe(404);
  expect(
    (
      await a.client.post("/api/auth/delete-user", {
        data: { password: a.pass },
      })
    ).ok(),
  ).toBeTruthy();
  expect((await a.client.get("/api/library")).status()).toBe(401);
  await b.client.post("/api/auth/delete-user", { data: { password: b.pass } });
  await Promise.all([a.client.dispose(), b.client.dispose(), guest.dispose()]);
});
test("password recovery revokes earlier sessions", async () => {
  const a = await verified(),
    next = password();
  await a.client.post("/api/auth/request-password-reset", {
    data: { email: a.email, redirectTo: base + "/account" },
  });
  const url = await inbox(a.email, "Reset");
  const response = await a.client.get(url, { maxRedirects: 0 });
  const location = response.headers().location;
  const token = new URL(location, base).searchParams.get("token");
  expect(token).toBeTruthy();
  expect(
    (
      await a.client.post("/api/auth/reset-password", {
        data: { token, newPassword: next },
      })
    ).ok(),
  ).toBeTruthy();
  expect((await a.client.get("/api/library")).status()).toBe(401);
  const replay = await a.client.post("/api/auth/reset-password", {
    data: { token, newPassword: password() },
  });
  expect(replay.ok()).toBe(false);
  const signIn = () =>
    a.client.post("/api/auth/sign-in/email", {
      data: { email: a.email, password: next },
    });
  let loginResult = await signIn();
  if (loginResult.status() === 429) {
    const seconds = Number(loginResult.headers()["x-retry-after"] ?? 11);
    await new Promise((resolve) => setTimeout(resolve, (seconds + 1) * 1000));
    loginResult = await signIn();
  }
  expect(loginResult.status()).toBe(200);
  await a.client.post("/api/auth/delete-user", { data: { password: next } });
  await a.client.dispose();
});
