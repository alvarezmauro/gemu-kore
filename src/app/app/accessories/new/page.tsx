import { redirect } from "next/navigation";
import { PageContainer } from "@/components/layout/page-container";
import { PageHeader } from "@/components/layout/page-header";
import { AuthCard } from "@/features/auth/components/auth-card";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import { getAccessoryCreationPageData } from "@/features/accessories/copy-queries.server";
import { AccessoryWizard } from "@/features/accessories/components/accessory-wizard";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Add accessory | GemuKore",
  referrer: "same-origin",
};
export default async function NewAccessoryPage() {
  const result = await getAccessoryCreationPageData();
  if (result.status !== "authorized") {
    if (result.status === "UNAUTHENTICATED") redirect("/login");
    if (result.status === "DENIED" || result.status === "FORBIDDEN")
      redirect("/access-denied");
    return (
      <AuthCard
        embedded
        title="Accessory creation unavailable"
        description="We couldn't load this form right now. Please try again."
      >
        <SignOutButton />
      </AuthCard>
    );
  }
  return (
    <PageContainer>
      <PageHeader
        title="Add an accessory"
        description="Choose an accessory and variant, record your copy’s details, then review before saving."
      />
      <AccessoryWizard
        locations={result.locations}
        accessories={result.accessories}
        canManageCatalog={result.canManageCatalog}
      />
    </PageContainer>
  );
}
