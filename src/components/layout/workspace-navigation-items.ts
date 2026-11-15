import type { NavigationItem } from "./navigation";

export function workspaceNavigationItems({
  canManageCatalog,
  canManagePublication,
}: {
  canManageCatalog: boolean;
  canManagePublication: boolean;
}): readonly NavigationItem[] {
  return [
    { label: "Your collection", href: "/app", icon: "overview" },
    { label: "Browse collection", href: "/app/collection", icon: "cards" },
    { label: "Search", href: "/app/search", icon: "search" },
    { label: "Locations", href: "/app/locations", icon: "locations" },
    { label: "Defects", href: "/app/defects", icon: "defects" },
    { label: "Photos", href: "/app/media", icon: "photos" },
    ...(canManageCatalog
      ? [
          {
            label: "Manage console catalog",
            href: "/app/catalog",
            icon: "catalog" as const,
          },
        ]
      : []),
    ...(canManagePublication
      ? [
          {
            label: "Public collection",
            href: "/app/settings/public",
            icon: "public" as const,
          },
        ]
      : []),
  ];
}

export function activeWorkspaceDestination(
  pathname: string,
): string | undefined {
  if (pathname === "/app") return "/app";
  if (!pathname.startsWith("/app/")) return undefined;
  const section = pathname.split("/")[2];
  if (["consoles", "games", "accessories", "enrichment"].includes(section)) {
    return "/app/collection";
  }
  if (
    pathname === "/app/settings/public" ||
    pathname.startsWith("/app/settings/public/")
  ) {
    return "/app/settings/public";
  }
  if (
    [
      "collection",
      "search",
      "locations",
      "defects",
      "media",
      "catalog",
    ].includes(section)
  ) {
    return `/app/${section}`;
  }
}
