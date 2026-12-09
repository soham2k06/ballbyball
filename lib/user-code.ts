/** No 0/o, 1/i/l: codes get read aloud and typed from screenshots. */
const ALPHABET = "23456789abcdefghjkmnpqrstuvwxyz";

function generateCode(length: number) {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  // 256 % 31 bias is negligible for a public handle.
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

/** Short public handle for a user, used in `?u=` share links (31^6 ≈ 887M). */
export const generateUserCode = () => generateCode(6);

/** Handle for a player, unique only among one user's players (31^3 = 29,791). */
export const generatePlayerCode = () => generateCode(3);

export const isObjectId = (s: string) => /^[a-f0-9]{24}$/i.test(s);
