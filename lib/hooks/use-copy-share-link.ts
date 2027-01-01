import { useLocation } from "@tanstack/react-router";

import { toast } from "sonner";

import { track } from "@/lib/analytics";
import { useAppSession } from "@/lib/auth/use-session";
import { shareUrl } from "@/lib/share";

/** Pages that show the signed-in user's data, so a share link can point at them. */
const SHAREABLE_PATHS = ["/matches", "/teams", "/players", "/records", "/versus", "/match/"];

/** Copies a link to the signed-in user's profile: the page on screen with its filters, if it shows their data. */
export function useCopyShareLink() {
  const session = useAppSession();
  const location = useLocation();

  return async () => {
    const code = session?.user?.code;
    if (!code) return toast.error("Error getting link");
    const { pathname, search } = location;
    const own = SHAREABLE_PATHS.some((p) => pathname.startsWith(p));
    const params = Object.fromEntries(
      Object.entries(search).flatMap(([k, v]) => (k !== "user" && typeof v === "string" ? [[k, v]] : [])),
    );
    try {
      await navigator.clipboard.writeText(own ? shareUrl(pathname, code, params) : shareUrl("/", code));
    } catch {
      return toast.error("Couldn't copy the link");
    }
    toast.success("Link copied to clipboard");
    track("content_shared", { content: "profile_link", method: "copy" });
  };
}
