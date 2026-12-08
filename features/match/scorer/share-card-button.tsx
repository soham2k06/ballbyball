"use client";

import { useState } from "react";

import { Loader2, Share2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

/**
 * Shares the match card image through the native share sheet (WhatsApp etc. on
 * phones), or downloads it where sharing files isn't supported.
 */
function ShareCardButton({
  matchId,
  matchName,
  userRef,
  className,
}: {
  matchId: string;
  matchName: string;
  userRef: string | null;
  className?: string;
}) {
  const [busy, setBusy] = useState(false);

  async function share() {
    setBusy(true);
    try {
      const qs = new URLSearchParams({ v: String(Date.now()), ...(userRef && { user: userRef }) });
      const res = await fetch(`/api/matches/${matchId}/card?${qs}`);
      if (!res.ok) throw new Error("Couldn't create the match card");
      const blob = await res.blob();
      const fileName = `${matchName.replace(/[^\w-]+/g, "-").replace(/^-|-$/g, "") || "match"}.png`;
      const file = new File([blob], fileName, { type: "image/png" });

      if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: matchName });
        } catch (err) {
          // Closing the share sheet isn't an error.
          if (err instanceof DOMException && err.name === "AbortError") return;
          throw err;
        }
        return;
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't share the match card");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button onClick={share} disabled={busy} className={className}>
      {busy ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Share2 className="mr-2 size-4" />}
      Share card
    </Button>
  );
}

export default ShareCardButton;
