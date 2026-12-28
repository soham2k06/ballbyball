/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** PostHog project API key (`phc_...`). Analytics is off without it. */
  readonly VITE_PUBLIC_POSTHOG_KEY?: string;
  readonly VITE_PUBLIC_POSTHOG_HOST?: string;
}
