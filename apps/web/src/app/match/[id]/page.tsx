import { MatchCentre } from "@/components/MatchCentre";

// Live match page is fully client-driven (WebSocket + polling); opting out
// of instant-navigation prerender validation.
export const instant = false;

export default async function MatchPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <MatchCentre matchId={id} />;
}
