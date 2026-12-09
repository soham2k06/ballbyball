import { signInWithGoogle } from "@/lib/auth/client";

import GoogleIcon from "./google-icon";
import { Button } from "./ui/button";

function GoogleButton() {
  return (
    <Button
      className="gap-2"
      variant="outline"
      onClick={() => signInWithGoogle()}
    >
      <GoogleIcon />
      Sign in
    </Button>
  );
}

export default GoogleButton;
