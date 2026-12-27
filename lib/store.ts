"use client";
import { useState, useEffect } from "react";
export function usePreference<T>(key: string, initial: T) {
  const [value, setValue] = useState(initial),
    [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      const v = localStorage.getItem(key);
      if (v) setValue(JSON.parse(v));
    } catch {}
    setReady(true);
  }, [key]);
  function change(v: T) {
    localStorage.setItem(key, JSON.stringify(v));
    setValue(v);
  }
  return [value, change, ready] as const;
}
export async function api(path: string, body?: object) {
  const res = await fetch(path, {
    method: body ? "POST" : "GET",
    cache: "no-store",
    ...(body
      ? {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {}),
  });
  const data = await res.json();
  if (!res.ok) throw Error(data.error || data.message || "Request failed.");
  return data;
}
export type Account = {
  user: null | { id: string; name: string; email: string; admin: boolean };
  email: boolean;
  testingSender?: boolean;
  google: boolean;
  available: boolean;
};
