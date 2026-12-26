// Cache only the first page of names and versions. Authorization and links
// always come from the database. A short expiry bounds stale reads on outages.
export async function metadataCache(
  owner: string,
  command: "GET" | "SET" | "DEL",
  rows?: unknown,
) {
  const url = process.env.UPSTASH_REDIS_REST_URL,
    token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return;
  try {
    const key = "ih:library:v1:" + owner;
    const response = await fetch(url, {
      method: "POST",
      cache: "no-store",
      signal: AbortSignal.timeout(1500),
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(
        command === "SET"
          ? ["SET", key, JSON.stringify(rows), "EX", 20]
          : [command, key],
      ),
    });
    if (response.ok && command === "GET") {
      const { result } = await response.json();
      const list = result && JSON.parse(result);
      if (Array.isArray(list)) return list;
    }
  } catch {
    /* The database remains authoritative. */
  }
}
