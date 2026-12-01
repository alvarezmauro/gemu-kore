"use client";

import { PaletteTrigger } from "@/features/search/components/command-palette";
import { SignOutButton } from "@/features/auth/components/sign-out-button";

export function WorkspaceHeaderActions() {
  return (
    <>
      <PaletteTrigger dashboard />
      <SignOutButton compact />
    </>
  );
}
