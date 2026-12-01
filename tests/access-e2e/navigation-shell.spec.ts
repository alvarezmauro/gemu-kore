import { expect, test } from "@playwright/test";
import { fixture, signIn } from "../helpers/model-browser";

test.setTimeout(60_000);

test.beforeEach(async () => {
  await fixture("reset");
});

for (const role of ["ADMIN", "EDITOR", "VIEWER"] as const) {
  test(`${role} keeps the dashboard navigation on every workspace page`, async ({
    page,
    context,
  }, info) => {
    await signIn(context, role);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/app");
    const mobile = info.project.name === "mobile-chromium";
    const navigation = () =>
      mobile
        ? page
            .getByRole("dialog")
            .getByRole("navigation", { name: "Main navigation" })
        : page
            .getByRole("complementary", { name: "Workspace sidebar" })
            .getByRole("navigation");
    const open = async () => {
      if (mobile)
        await page.getByRole("button", { name: "Open navigation" }).click();
    };
    const close = async () => {
      if (mobile)
        await page
          .getByRole("dialog")
          .getByRole("button", { name: "Close", exact: true })
          .click();
    };
    const menu = async () =>
      navigation()
        .getByRole("link")
        .evaluateAll((links) =>
          links.map((link) => ({
            href: link.getAttribute("href"),
            label: link.getAttribute("aria-label") ?? link.textContent?.trim(),
          })),
        );
    await open();
    const expected = await menu();
    expect(expected).toHaveLength(role === "ADMIN" ? 8 : 6);
    await close();
    const routes = [
      "/app/collection",
      "/app/locations",
      "/app/search",
      "/app/defects",
      "/app/media",
      ...(role !== "VIEWER"
        ? ["/app/consoles/new", "/app/games/new", "/app/accessories/new"]
        : []),
      ...(role === "ADMIN"
        ? [
            "/app/catalog",
            "/app/catalog/games",
            "/app/catalog/accessories",
            "/app/settings/public",
          ]
        : []),
    ];
    for (const route of routes) {
      await page.goto(route);
      const header = page.locator(".workspace-header");
      await expect(header).toBeVisible();
      await expect(
        header.getByRole("button", { name: "Sign out", exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Sign out", exact: true }),
      ).toHaveCount(1);
      await expect(
        header.getByRole("button", { name: /Search your collection/ }),
      ).toBeVisible();
      await expect(header.locator(".workspace-greeting")).toHaveText(
        "Welcome back, collector.",
      );
      await open();
      expect(await menu()).toEqual(expected);
      const activeHref = route.startsWith("/app/catalog")
        ? "/app/catalog"
        : /^\/app\/(consoles|games|accessories)\//.test(route)
          ? "/app/collection"
          : route;
      await expect(
        navigation().locator('[aria-current="page"]'),
      ).toHaveAttribute("href", activeHref);
      await close();
      if (!mobile) {
        await expect(
          page.getByRole("button", { name: "Add item", exact: true }),
        ).toHaveCount(role === "VIEWER" ? 0 : 1);
      }
    }
    if (!mobile && role !== "VIEWER") {
      await page.getByRole("button", { name: "Add item", exact: true }).click();
      await expect(
        page.getByRole("menuitem", { name: "Add game", exact: true }),
      ).toHaveAttribute("href", "/app/games/new");
    }
  });
}
test.afterAll(async () => {
  await fixture("reset");
});

test("page errors and recovery stay inside the mounted workspace shell", async ({
  page,
  context,
}) => {
  await signIn(context, "ADMIN");
  await page.goto("/app/settings/public?offset=invalid");
  await expect(
    page.getByRole("heading", { name: "Publication settings unavailable" }),
  ).toBeVisible();
  await expect(page.getByRole("main")).toHaveCount(1);
  await expect(page.locator("#main-content")).toHaveCount(1);
  await expect(page.locator("header")).toHaveCount(1);
  const header = await page.locator(".workspace-header").elementHandle();
  const main = await page.getByRole("main").elementHandle();
  await page
    .getByRole("link", { name: "Reload settings", exact: true })
    .click();
  await expect(
    page.getByRole("heading", {
      name: "Public collection",
      level: 1,
      exact: true,
    }),
  ).toBeVisible();
  expect(await header!.evaluate((element) => element.isConnected)).toBe(true);
  expect(await main!.evaluate((element) => element.isConnected)).toBe(true);
});

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`workspace chrome stays mounted during navigation with ${reducedMotion} motion`, async ({
    page,
    context,
  }, info) => {
    await signIn(context);
    await page.emulateMedia({ reducedMotion });
    await page.goto("/app");
    const mobile = info.project.name === "mobile-chromium";
    const rail = page.locator(".workspace-rail");
    if (!mobile) {
      await rail
        .getByRole("button", { name: "Workspace menu", exact: true })
        .click();
      await expect(rail).toHaveCSS("width", "72px");
    }
    await expect
      .poll(() =>
        page
          .locator(".hamburger-icon")
          .evaluateAll(
            (icons) =>
              icons.flatMap((icon) => icon.getAnimations({ subtree: true }))
                .length,
          ),
      )
      .toBe(0);
    const original = await page.evaluateHandle(() => {
      const selectors = [
        ".application-shell",
        ".workspace-rail",
        ".workspace-header",
        "#main-content",
        ".rail-menu-button",
        ".rail-menu-button svg",
        ".workspace-header .hamburger-icon",
        ".workspace-brand",
        ".workspace-header-actions button",
        ".rail-add-button",
      ];
      const nodes = selectors.map((selector) =>
        document.querySelector(selector)!,
      );
      const observed = { selectors, nodes, transitions: 0 };
      document.querySelectorAll(".hamburger-icon").forEach((icon) =>
        icon.addEventListener("transitionrun", () => {
          observed.transitions += 1;
        }),
      );
      return observed;
    });
    for (const [label, path, heading] of [
      ["Locations", "/app/locations", "Locations"],
      ["Browse collection", "/app/collection", "Your collection"],
      ["Search", "/app/search", "Search"],
      ["Your collection", "/app", "Your collection"],
    ]) {
      if (mobile)
        await page.getByRole("button", { name: "Open navigation" }).click();
      const nav = mobile
        ? page.getByRole("dialog").getByRole("navigation")
        : rail.getByRole("navigation");
      await nav.getByRole("link", { name: label, exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`${path}$`));
      await expect(
        page
          .getByRole("main")
          .getByRole("heading", { name: heading, level: 1, exact: true }),
      ).toBeVisible();
      expect(
        await original.evaluate(({ nodes, selectors }) =>
          nodes.every(
            (node, index) =>
              node.isConnected &&
              node === document.querySelector(selectors[index]),
          ),
        ),
      ).toBe(true);
      if (!mobile) {
        await expect(rail).toHaveAttribute("data-expanded", "false");
        expect(await original.evaluate(({ transitions }) => transitions)).toBe(
          0,
        );
      }
    }
    await original.dispose();
  });
}

test("sidebar preserves both chosen states across real page navigation", async ({
  page,
  context,
}) => {
  await signIn(context);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/app");
  const rail = page.getByRole("complementary", { name: "Workspace sidebar" });
  await expect(rail).toHaveAttribute("data-expanded", "true");
  await rail
    .getByRole("button", { name: "Workspace menu", exact: true })
    .click();
  await rail.getByRole("link", { name: "Locations", exact: true }).click();
  await expect(page).toHaveURL(/\/app\/locations$/);
  await expect(rail).toHaveCSS("width", "72px");
  await rail
    .getByRole("link", { name: "Browse collection", exact: true })
    .click();
  await expect(page).toHaveURL(/\/app\/collection$/);
  await expect(rail).toHaveAttribute("data-expanded", "false");
  await rail
    .getByRole("button", { name: "Workspace menu", exact: true })
    .click();
  await rail.getByRole("link", { name: "Locations", exact: true }).click();
  await expect(page).toHaveURL(/\/app\/locations$/);
  await expect(rail).toHaveCSS("width", "240px");
  await page.goBack();
  await expect(page).toHaveURL(/\/app\/collection$/);
  await expect(rail).toHaveAttribute("data-expanded", "true");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(rail).toBeHidden();
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page
    .getByRole("dialog")
    .getByRole("link", { name: "Locations", exact: true })
    .click();
  await expect(page).toHaveURL(/\/app\/locations$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(rail).toHaveCSS("width", "240px");
});

for (const javaScriptEnabled of [false, true]) {
  test(`sidebar reserves its wide-screen width with JavaScript ${javaScriptEnabled ? "enabled" : "disabled"}`, async ({
    browser,
  }) => {
    const context = await browser.newContext({
      javaScriptEnabled,
      ignoreHTTPSErrors: true,
      viewport: { width: 1920, height: 1080 },
    });
    try {
      await signIn(context, "ADMIN");
      const page = await context.newPage();
      await page.goto("https://127.0.0.1:3111/app/locations");
      const slot = page.locator(".workspace-rail-slot");
      await expect(slot).toHaveCSS("width", "288px");
      await page.setViewportSize({ width: 1440, height: 900 });
      await expect(slot).toHaveCSS("width", "240px");
      await page.setViewportSize({ width: 1920, height: 1080 });
      await expect(slot).toHaveCSS("width", "288px");
    } finally {
      await context.close();
    }
  });
}
