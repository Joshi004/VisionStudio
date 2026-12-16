import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { MantineProvider } from "@mantine/core";
import { QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "react-router/dom";

import "@fontsource-variable/inter";
// Mantine's styles go in the `mantine` cascade layer, so the theme's CSS overrides them cleanly.
import "@mantine/core/styles.layer.css";
import "./ui/theme/global.css";

import { ConfirmDialogHost } from "./components/common/ConfirmDialogHost";
import { installMediaCoordinator } from "./mediaCoordinator";
import { queryClient } from "./queryClient";
import { router } from "./router";
import { cssVariablesResolver, theme } from "./ui/theme";

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Root element #root not found");
}

installMediaCoordinator();

createRoot(rootElement).render(
  <StrictMode>
    <MantineProvider theme={theme} cssVariablesResolver={cssVariablesResolver} defaultColorScheme="auto">
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
        <ConfirmDialogHost />
      </QueryClientProvider>
    </MantineProvider>
  </StrictMode>,
);
