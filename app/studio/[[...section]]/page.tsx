import { notFound } from "next/navigation";
import { Studio } from "@/components/Studio";
import { pages } from "@/lib/navigation";
export default async function Page({
  params,
}: {
  params: Promise<{ section?: string[] }>;
}) {
  const { section } = await params;
  const id = section?.[0] ?? "overview";
  if ((section?.length ?? 0) > 1 || !pages.some((p) => p.id === id)) notFound();
  return <Studio page={id} />;
}
