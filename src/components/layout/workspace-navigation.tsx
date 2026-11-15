"use client";

import { createContext, useContext, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import type { NavigationItem } from "./navigation";
import { activeWorkspaceDestination } from "./workspace-navigation-items";

type WorkspaceNavigation = {
  items: readonly NavigationItem[];
  action?: ReactNode;
};

const WorkspaceNavigationContext = createContext<WorkspaceNavigation | null>(
  null,
);

export function WorkspaceNavigationProvider({
  children,
  items,
  action,
}: WorkspaceNavigation & { children: ReactNode }) {
  const pathname = usePathname();
  const active = activeWorkspaceDestination(pathname);
  return (
    <WorkspaceNavigationContext
      value={{
        items: items.map((item) => ({
          ...item,
          current: item.href === active,
        })),
        action,
      }}
    >
      {children}
    </WorkspaceNavigationContext>
  );
}

export function useWorkspaceNavigation(
  items: readonly NavigationItem[] = [],
  action?: ReactNode,
): WorkspaceNavigation {
  return useContext(WorkspaceNavigationContext) ?? { items, action };
}
