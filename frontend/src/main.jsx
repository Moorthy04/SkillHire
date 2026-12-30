import "./index.css";

import { QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router";
import { Toaster } from "sonner";

import { ConfirmProvider } from "@/components/ui";
import { AuthProvider } from "@/lib/auth";
import { queryClient } from "@/lib/query";

import { router } from "./router";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ConfirmProvider>
          <RouterProvider router={router} />
          <Toaster
            position="top-center"
            closeButton
            toastOptions={{
              classNames: {
                toast:
                  "!rounded-2xl !border-hairline !bg-elevated/95 !backdrop-blur-xl !shadow-float !text-ink !font-sans",
                description: "!text-ink-2",
              },
            }}
          />
        </ConfirmProvider>
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>,
);
