"use client";

import {
  createContext,
  useContext,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";

type SidebarState = [boolean, Dispatch<SetStateAction<boolean>>];

const WorkspaceSidebarContext = createContext<SidebarState | null>(null);

// The private layout and its shell survive page navigation. Content services
// continue to authorize every page and operation on the server.
export function WorkspaceSidebarProvider({
  children,
}: {
  children: ReactNode;
}) {
  const state = useState(true);
  return (
    <WorkspaceSidebarContext value={state}>{children}</WorkspaceSidebarContext>
  );
}

export function useWorkspaceSidebarState(): SidebarState {
  const shared = useContext(WorkspaceSidebarContext);
  // Standalone shells (the design preview) work without a private layout.
  const local = useState(true);
  return shared ?? local;
}
