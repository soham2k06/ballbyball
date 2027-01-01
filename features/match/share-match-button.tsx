import { useState } from "react";

import { Loader2, Share2 } from "lucide-react";
import { toast } from "sonner";

import { share, shareUrl } from "@/lib/share";
import { cn } from "@/lib/utils";

import { Button } from "@/components/ui/button";

interface ShareMatchInput {
  matchId: string;
  matchName: string;
  /** Owner's share code, so the link opens for people who aren't signed in. */
  ownerRef: string | null;
  /** e.g. "Tigers won by 12 runs". */
  result?: string | null;
}

/**
 * Shares the match card image through the native share sheet (WhatsApp etc. on
 * phones) with a link to the full match page, or downloads it and copies the
 * link where sharing files isn't supported.
 */
export function useShareMatch({ matchId, matchName, ownerRef, result }: ShareMatchInput) {
  const [busy, setBusy] = useState(false);

  async function handleShare() {
    setBusy(true);
    try {
      const qs = new URLSearchParams({ v: String(Date.now()) });
      if (ownerRef) qs.set("user", ownerRef);
      const res = await fetch(`/api/matches/${matchId}/card?${qs}`);
      if (!res.ok) throw new Error("Couldn't create the match card");
      const blob = await res.blob();
      const fileName = `${matchName.replace(/[^\w-]+/g, "-").replace(/^-|-$/g, "") || "match"}.png`;
      await share({
        content: "match_card",
        title: matchName,
        text: `${matchName}${result ? `: ${result}` : ""}. Full scorecard and stats:`,
        url: shareUrl(`/match/${matchId}`, ownerRef),
        file: new File([blob], fileName, { type: "image/png" }),
      });
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Couldn't share the match card",
      );
    } finally {
      setBusy(false);
    }
  }

  return { share: handleShare, busy };
}

function ShareMatchButton({ className, ...match }: ShareMatchInput & { className?: string }) {
  const { share: handleShare, busy } = useShareMatch(match);

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={handleShare}
      disabled={busy}
      aria-label={`Share ${match.matchName}`}
      title="Share"
      className={cn("shrink-0", className)}
    >
      {busy ? (
        <Loader2 className="size-4 animate-spin" />
      ) : (
        <Share2 className="size-4" />
      )}
    </Button>
  );
}

export default ShareMatchButton;
