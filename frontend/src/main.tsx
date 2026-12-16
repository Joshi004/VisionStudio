import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { MantineProvider } from "@mantine/core";
import { QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "react-router/dom";

import "@mantine/core/styles.css";

import { ConfirmDialogHost } from "./components/common/ConfirmDialogHost";
import { installMediaCoordinator } from "./mediaCoordinator";
import { queryClient } from "./queryClient";
import { router } from "./router";

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Root element #root not found");
}

installMediaCoordinator();

createRoot(rootElement).render(
  <StrictMode>
    <MantineProvider>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
        <ConfirmDialogHost />
      </QueryClientProvider>
    </MantineProvider>
  </StrictMode>,
);
