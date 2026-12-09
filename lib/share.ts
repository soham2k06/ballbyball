import { toast } from "sonner";

interface ShareInput {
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
export async function share({ title, text, url, file }: ShareInput) {
  // Many apps (WhatsApp included) drop `url` when files are attached, so the link rides in the text.
  const message = `${text}\n${url}`;
  try {
    if (file && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title, text: message });
      return;
    }
    if (!file && navigator.share) {
      await navigator.share({ title, text, url });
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
}

/** Absolute app link that opens for anyone, carrying the owner's `?user=` ref. */
export function shareUrl(path: string, ownerId: string | null, params: Record<string, string | null | undefined> = {}) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) qs.set(k, v);
  if (ownerId) qs.set("user", ownerId);
  const q = qs.toString();
  return `${window.location.origin}${path}${q ? `?${q}` : ""}`;
}
