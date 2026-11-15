import { redirect } from "next/navigation";
import { PageContainer } from "@/components/layout/page-container";
import { PageHeader } from "@/components/layout/page-header";
import { AuthCard } from "@/features/auth/components/auth-card";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import { getSearchPageData } from "@/features/search/queries.server";
import { CollectionWorkspace } from "@/features/search/components/collection-workspace";
export const dynamic = "force-dynamic";
export const metadata = { title: "Search | GemuKore", referrer: "same-origin" };
export default async function SearchPage() {
  const result = await getSearchPageData();
  if (result.status !== "authorized") {
    if (result.status === "UNAUTHENTICATED") redirect("/login");
    if (result.status === "DENIED") redirect("/access-denied");
    return (
      <AuthCard
        embedded
        title="Search unavailable"
        description="We couldn't check your access right now. Please try again."
      >
        <SignOutButton />
      </AuthCard>
    );
  }
  return (
    <PageContainer>
      <PageHeader
        title="Search"
        description="Find the consoles, games and accessories you own, including the details of each physical copy."
      />
      <CollectionWorkspace options={result.options} />
      <SignOutButton />
    </PageContainer>
  );
}
