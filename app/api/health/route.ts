export const dynamic = "force-dynamic";
export function GET() {
  return Response.json(
    { service: "InsightHub", status: "ok" },
    {
      headers: {
        "Cache-Control": "no-store",
        "X-Request-Id": crypto.randomUUID(),
      },
    },
  );
}
