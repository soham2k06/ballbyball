import { toast } from "sonner";

import { track } from "@/lib/analytics";
import type { AnalyticsEvents } from "@/lib/analytics/events";

interface ShareInput {
  /** What's being shared, for analytics. */
  content: AnalyticsEvents["content_shared"]["content"];
  title: string;
  text: string;
  /** Absolute link to open the full view. */
  url: string;
  /** Image to attach where the device can share files. */
  file?: File;
}

const isAbort = (err: unknown) => err instanceof DOMException && err.name === "AbortError";

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function download(file: File) {
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Opens the native share sheet with the text and link (plus the image when given).
 * Where sharing isn't supported, the image is downloaded and the text copied instead.
 */
export async function share({ content, title, text, url, file }: ShareInput) {
  // Many apps (WhatsApp included) drop `url` when files are attached, so the link rides in the text.
  const message = `${text}\n${url}`;
  try {
    if (file && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title, text: message });
      track("content_shared", { content, method: "native" });
      return;
    }
    if (!file && navigator.share) {
      await navigator.share({ title, text, url });
      track("content_shared", { content, method: "native" });
      return;
    }
  } catch (err) {
    // Closing the share sheet isn't an error.
    if (isAbort(err)) return;
    throw err;
  }

  if (file) download(file);
  if (await copy(message)) toast.success(file ? "Image saved, link copied" : "Link copied");
  else if (!file) throw new Error("Couldn't share or copy the link");
  track("content_shared", { content, method: file ? "download" : "copy" });
}

/** Absolute app link that opens for anyone, carrying the owner's `?u=` ref. */
export function shareUrl(path: string, ownerRef: string | null, params: Record<string, string | null | undefined> = {}) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) qs.set(k, v);
  if (ownerRef) qs.set("u", ownerRef);
  const q = qs.toString();
  return `${window.location.origin}${path}${q ? `?${q}` : ""}`;
}
