import { redirect } from "next/navigation";
import { PageContainer } from "@/components/layout/page-container";
import { AuthCard } from "@/features/auth/components/auth-card";
import { LocationManager } from "@/features/locations/components/location-manager";
import { getLocationsPageData } from "@/features/locations/queries.server";

export const dynamic = "force-dynamic";
export const metadata = { title: "Locations | GemuKore" };

export default async function LocationsPage() {
  const result = await getLocationsPageData();
  if (result.status !== "authorized") {
    if (result.status === "UNAUTHENTICATED") redirect("/login");
    if (result.status === "DENIED") redirect("/access-denied");
    return (
      <AuthCard
        embedded
        title="Locations unavailable"
        description="We couldn't load locations right now. Please try again in a moment."
      />
    );
  }
  return (
    <PageContainer className="workspace-enter">
      <LocationManager
        locations={result.locations}
        canManage={result.canManage}
      />
    </PageContainer>
  );
}
