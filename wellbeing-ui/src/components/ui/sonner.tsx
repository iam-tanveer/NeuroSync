"use client";

import type { CSSProperties } from "react";
import { Toaster as Sonner, ToasterProps } from "sonner@2.0.3";

interface AppToasterProps extends ToasterProps {
  themeMode?: "light" | "dark";
}

const Toaster = ({ themeMode = "light", ...props }: AppToasterProps) => {
  return (
    <Sonner
      theme={themeMode}
      position="bottom-right"
      closeButton
      className="toaster group"
      toastOptions={{
        style: {
          background: "var(--ns-surface)",
          color: "var(--ns-text)",
          border: "1px solid var(--ns-border-strong)",
          boxShadow: "var(--ns-shadow-md)",
        },
      }}
      style={
        {
          "--normal-bg": "var(--ns-surface)",
          "--normal-text": "var(--ns-text)",
          "--normal-border": "var(--ns-border-strong)",
        } as CSSProperties
      }
      {...props}
    />
  );
};

export { Toaster };
