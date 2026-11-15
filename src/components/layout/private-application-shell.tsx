"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { ApplicationShell } from "./application-shell";

// Mounted by app/layout.tsx, so route changes update presentation and the
// server-rendered content slot without replacing the navigation controls.
export function PrivateApplicationShell({
  children,
  headerActions,
}: {
  children: ReactNode;
  headerActions: ReactNode;
}) {
  const pathname = usePathname();
  const dashboard = pathname === "/app";
  const context = pathname.startsWith("/app/catalog")
    ? "Catalog administration"
    : pathname.startsWith("/app/settings/public")
      ? "Public collection"
      : "Your collection";

  return (
    <ApplicationShell
      context={context}
      dashboard={dashboard}
      headerActions={headerActions}
    >
      {children}
    </ApplicationShell>
  );
}
