import {
  available,
  emailEnabled,
  testingSender,
  googleEnabled,
  platform,
} from "@/server/platform.mjs";
export async function GET(req: Request) {
  let user = null;
  try {
    if (available) {
      const session = await platform().auth.api.getSession({
        headers: req.headers,
      });
      if (session)
        user = {
          id: session.user.id,
          name: session.user.name,
          email: session.user.email.endsWith("@passkey.invalid")
            ? "Passkey account"
            : session.user.email,
          admin: session.user.id === process.env.ADMIN_USER_ID,
        };
    }
  } catch {
    return Response.json(
      { user: null, email: false, google: false, available: false },
      { status: 503 },
    );
  }
  return Response.json(
    {
      user,
      email: available && emailEnabled,
      testingSender: available && emailEnabled && testingSender,
      google: available && googleEnabled,
      available,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
