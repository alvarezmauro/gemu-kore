import { redirect } from "next/navigation";
import { PageContainer } from "@/components/layout/page-container";
import { PageHeader } from "@/components/layout/page-header";
import { AuthCard } from "@/features/auth/components/auth-card";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import { getConsoleCreationPageData } from "@/features/consoles/queries.server";
import { ConsoleWizard } from "@/features/consoles/components/console-wizard";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Add console | GemuKore",
  referrer: "same-origin",
};
export default async function NewConsolePage() {
  const result = await getConsoleCreationPageData();
  if (result.status !== "authorized") {
    if (result.status === "UNAUTHENTICATED") redirect("/login");
    if (result.status === "DENIED" || result.status === "FORBIDDEN")
      redirect("/access-denied");
    return (
      <AuthCard
        embedded
        title="Console creation unavailable"
        description="We couldn't load this form right now. Please try again."
      >
        <SignOutButton />
      </AuthCard>
    );
  }
  return (
    <PageContainer>
      <PageHeader
        title="Add a console"
        description="Choose its catalog identity, record your copy's details, then review before saving."
      />
      <ConsoleWizard
        platforms={result.platforms}
        locations={result.locations}
      />
    </PageContainer>
  );
}
