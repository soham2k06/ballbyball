/** No 0/o, 1/i/l: codes get read aloud and typed from screenshots. */
const ALPHABET = "23456789abcdefghjkmnpqrstuvwxyz";
const LENGTH = 6;

/** Short public handle for a user, used in `?user=` share links (31^6 ≈ 887M). */
export function generateUserCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(LENGTH));
  // 256 % 31 bias is negligible for a public handle.
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

export const isObjectId = (s: string) => /^[a-f0-9]{24}$/i.test(s);
