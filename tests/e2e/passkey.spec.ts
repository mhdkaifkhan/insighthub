import { test, expect } from "@playwright/test";
test("passkey sign-in, private copies, isolation, snapshot revocation and deletion", async ({
  browser,
  request,
  baseURL,
}) => {
  test.setTimeout(125000);
  const origin = baseURL!;
  const users = [];
  try {
    for (let i = 0; i < 2; i++) {
      const ctx = await browser.newContext({ baseURL: origin });
      users.push(ctx);
      const page = await ctx.newPage();
      const cdp = await ctx.newCDPSession(page);
      await cdp.send("WebAuthn.enable");
      await cdp.send("WebAuthn.addVirtualAuthenticator", {
        options: {
          protocol: "ctap2",
          transport: "internal",
          hasResidentKey: true,
          hasUserVerification: true,
          isUserVerified: true,
          automaticPresenceSimulation: true,
        },
      });
      page.on("response", (r) => {
        if (r.url().includes("/api/"))
          console.log(new URL(r.url()).pathname, r.status());
      });
      await page.goto("/account");
      await page.getByText("Create a passkey account", { exact: true }).click();
      await page.waitForURL("**/studio", { timeout: 20000 });
      const profile = async () =>
        (await (await ctx.request.get("/api/account")).json()).user;
      const user = await profile();
      expect(user.email).toBe("Passkey account");
      if (!i) {
        await page.reload();
        expect((await profile()).id).toBe(user.id);
        const previous = await browser.newContext({
          baseURL: origin,
          storageState: await ctx.storageState(),
        });
        expect((await previous.request.get("/api/library")).status()).toBe(200);
        expect(
          (
            await ctx.request.post("/api/auth/sign-out", {
              headers: { origin },
              data: {},
            })
          ).ok(),
        ).toBe(true);
        expect(await profile()).toBeNull();
        expect((await previous.request.get("/api/library")).status()).toBe(401);
        await previous.close();
        await page.goto("/account");
        await page.getByText("Sign in with a passkey", { exact: true }).click();
        await page.waitForURL("**/studio", { timeout: 20000 });
        expect((await profile()).id).toBe(user.id);
      }
    }
    const [a, b] = users.map((c) => c.request);
    const post = (data: object) =>
      a.post("/api/library", { headers: { origin }, data });
    const list = async () =>
      (await (await a.get("/api/library")).json()).datasets;
    expect(await list()).toEqual([]);
    const payload = {
      op: "save",
      name: "Synthetic test",
      data: {
        original: {
          columns: ["City", "Private field"],
          rows: Array(3).fill(["East", "private row"]),
        },
        steps: [],
      },
    };
    const saved = await post(payload);
    expect(saved.status()).toBe(200);
    const { id } = await saved.json();
    expect((await list())[0].id).toBe(id);
    expect((await list())[0].version).toBe(1);
    expect((await b.get("/api/library?id=" + id)).status()).toBe(404);
    expect((await b.get("/api/library?admin=1")).status()).toBe(403);
    expect(
      (
        await b.post("/api/library", {
          headers: { origin },
          data: { op: "delete", id },
        })
      ).status(),
    ).toBe(404);
    expect((await post({ ...payload, id, version: 1 })).status()).toBe(200);
    expect((await post({ ...payload, id, version: 1 })).status()).toBe(409);
    expect((await list())[0].version).toBe(2);
    expect(
      (
        await post({
          op: "share",
          id,
          version: 1,
          col: 0,
          title: "Stale review",
        })
      ).status(),
    ).toBe(409);
    const { token } = await (
      await post({
        op: "share",
        id,
        version: 2,
        col: 0,
        title: "Aggregate test",
      })
    ).json();
    const view = await request.get("/shared/" + token);
    expect(view.status()).toBe(200);
    const body = await view.text();
    expect(body).toContain("Aggregate test");
    expect(body).not.toContain("private row");
    expect((await post({ op: "revoke", id: token })).ok()).toBe(true);
    expect((await request.get("/shared/" + token)).status()).toBe(404);
    expect((await post({ op: "delete", id })).ok()).toBe(true);
    expect(await list()).toEqual([]);
  } finally {
    for (const ctx of users) {
      const result = await ctx.request.post("/api/auth/delete-user", {
        headers: { origin },
        data: {},
      });
      console.log("cleanup", result.status());
      expect.soft(result.ok()).toBe(true);
      expect.soft((await ctx.request.get("/api/library")).status()).toBe(401);
      await ctx.close();
    }
  }
});
