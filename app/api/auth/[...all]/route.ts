import { available, platform } from "@/server/platform.mjs";
async function handle(req: Request) {
  if (!available)
    return Response.json(
      { message: "Account services are unconfigured." },
      { status: 503 },
    );
  try {
    return await platform().auth.handler(req);
  } catch {
    return Response.json(
      { message: "Account service unavailable." },
      { status: 503 },
    );
  }
}
export { handle as GET, handle as POST };
