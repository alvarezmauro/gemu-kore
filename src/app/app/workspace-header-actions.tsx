"use client";

import { usePathname } from "next/navigation";
import { PaletteTrigger } from "@/features/search/components/command-palette";
import { SignOutButton } from "@/features/auth/components/sign-out-button";

export function WorkspaceHeaderActions() {
  const dashboard = usePathname() === "/app";
  return (
    <>
      <PaletteTrigger dashboard={dashboard} compact={!dashboard} />
      <span hidden={!dashboard}>
        <SignOutButton compact />
      </span>
    </>
  );
}
