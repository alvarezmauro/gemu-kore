import { redirect } from "next/navigation";
import { DashboardUnavailable } from "@/features/dashboard/components/dashboard-unavailable";
import { getDashboardPageData } from "@/features/dashboard/queries.server";
import { Dashboard } from "@/features/dashboard/components/dashboard";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Your collection | GemuKore",
  referrer: "same-origin",
};
export default async function PrivateEntryPage() {
  const result = await getDashboardPageData();
  if (result.status !== "authorized") {
    if (result.status === "UNAUTHENTICATED") redirect("/login");
    if (result.status === "DENIED") redirect("/access-denied");
    return <DashboardUnavailable embedded />;
  }
  return <Dashboard data={result.data} />;
}
