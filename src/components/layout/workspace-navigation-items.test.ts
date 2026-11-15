import { describe, expect, it } from "vitest";
import {
  activeWorkspaceDestination,
  workspaceNavigationItems,
} from "./workspace-navigation-items";

describe("workspace navigation", () => {
  it("keeps the dashboard destinations in order with authorized admin entries", () => {
    const base = workspaceNavigationItems({
      canManageCatalog: false,
      canManagePublication: false,
    });
    expect(base.map((item) => item.href)).toEqual([
      "/app",
      "/app/collection",
      "/app/search",
      "/app/locations",
      "/app/defects",
      "/app/media",
    ]);
    expect(
      workspaceNavigationItems({
        canManageCatalog: true,
        canManagePublication: true,
      }),
    ).toEqual([
      ...base,
      {
        label: "Manage console catalog",
        href: "/app/catalog",
        icon: "catalog",
      },
      {
        label: "Public collection",
        href: "/app/settings/public",
        icon: "public",
      },
    ]);
  });

  it.each([
    ["/app", "/app"],
    ["/app/collection", "/app/collection"],
    ["/app/consoles/copy-id", "/app/collection"],
    ["/app/games/new", "/app/collection"],
    ["/app/accessories/copy-id", "/app/collection"],
    ["/app/enrichment", "/app/collection"],
    ["/app/search", "/app/search"],
    ["/app/locations", "/app/locations"],
    ["/app/defects", "/app/defects"],
    ["/app/media", "/app/media"],
    ["/app/catalog/games/packaging", "/app/catalog"],
    ["/app/catalog/accessories", "/app/catalog"],
    ["/app/settings/public", "/app/settings/public"],
    ["/app/unknown", undefined],
    ["/app/catalog-other", undefined],
    ["/collection/catalog", undefined],
  ])("highlights the parent destination for %s", (pathname, expected) => {
    expect(activeWorkspaceDestination(pathname)).toBe(expected);
  });
});
