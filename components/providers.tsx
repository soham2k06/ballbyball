import type { ComponentProps } from "react";

import { NuqsAdapter } from "nuqs/adapters/tanstack-router";
import { ThemeProvider, useTheme } from "next-themes";

import { Toaster } from "./ui/sonner";

// The QueryClient is created per request in src/router.tsx and provided by the
// router's SSR query integration.
export function Provider({
  children,
  ...props
}: ComponentProps<typeof ThemeProvider>) {
  return (
    <NuqsAdapter>
      <ThemeProvider {...props}>
        {children}
        <ToasterComponent />
      </ThemeProvider>
    </NuqsAdapter>
  );
}

function ToasterComponent() {
  const theme = useTheme();
  return (
    <Toaster
      position="top-right"
      richColors
      closeButton
      theme={theme.theme as "light" | "dark" | "system"}
    />
  );
}
