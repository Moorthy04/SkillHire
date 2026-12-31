import "./index.css";

import { QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router";
import { Toaster } from "sonner";

import { ConfirmProvider } from "@/components/ui";
import { AuthProvider } from "@/lib/auth";
import { queryClient } from "@/lib/query";
import { useTheme } from "@/lib/theme";

import { router } from "./router";

/* Toasts are frosted glass and follow the appearance the person picked, not just the system's. */
function ThemedToaster() {
  const { theme } = useTheme();
  return (
    <Toaster
      theme={theme}
      position="top-center"
      closeButton
      toastOptions={{
        classNames: {
          toast:
            "!rounded-2xl !border-0 !bg-[var(--sheet-bg)] !backdrop-blur-2xl !backdrop-saturate-[1.8] !text-ink !font-sans " +
            "!shadow-[inset_0_1px_0_var(--glass-edge),inset_0_0_0_0.5px_var(--glass-rim),var(--shadow-float)]",
          description: "!text-ink-2",
        },
      }}
    />
  );
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ConfirmProvider>
          <RouterProvider router={router} />
          <ThemedToaster />
        </ConfirmProvider>
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>,
);
