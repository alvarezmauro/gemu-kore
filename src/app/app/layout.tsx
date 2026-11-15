import type { ReactNode } from "react";
import { getPrivateWelcomePageData } from "@/features/auth/queries.server";
import { CommandPalette } from "@/features/search/components/command-palette";
import { WorkspaceSidebarProvider } from "@/components/layout/workspace-sidebar-state";
import { WorkspaceNavigationProvider } from "@/components/layout/workspace-navigation";
import { workspaceNavigationItems } from "@/components/layout/workspace-navigation-items";
import { AddItemMenu } from "@/components/layout/workspace-menu";
import { canPerform } from "@/server/policies/permissions";
import { PrivateApplicationShell } from "@/components/layout/private-application-shell";
import { WorkspaceHeaderActions } from "./workspace-header-actions";
import { DashboardUnavailable } from "@/features/dashboard/components/dashboard-unavailable";

export default async function PrivateLayout({
  children,
}: {
  children: ReactNode;
}) {
  const access = await getPrivateWelcomePageData();
  if (access.status === "UNAVAILABLE") return <DashboardUnavailable />;
  return access.status === "authorized" ? (
    <WorkspaceSidebarProvider>
      <WorkspaceNavigationProvider
        items={workspaceNavigationItems({
          canManageCatalog: canPerform(access.welcome.role, "catalog.manage"),
          canManagePublication: canPerform(
            access.welcome.role,
            "publication.manage",
          ),
        })}
        action={
          canPerform(access.welcome.role, "collection.manage") ? (
            <AddItemMenu />
          ) : undefined
        }
      >
        <CommandPalette>
          <PrivateApplicationShell headerActions={<WorkspaceHeaderActions />}>
            {children}
          </PrivateApplicationShell>
        </CommandPalette>
      </WorkspaceNavigationProvider>
    </WorkspaceSidebarProvider>
  ) : (
    children
  );
}
