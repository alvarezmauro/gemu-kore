import { expect, test } from "@playwright/test";
import { fixture, signIn } from "../helpers/model-browser";
// Fixtures, screenshots and multiple real page visits share this journey budget.
// Individual assertions and server/database deadlines keep their normal limits.
test.setTimeout(60_000);
test.beforeEach(async () => {
  await fixture("reset-search");
  await fixture("reset");
});
test.afterAll(async () => {
  await fixture("reset-search");
  await fixture("reset");
});
const stats = {
  "Total items": "12",
  Consoles: "4",
  Games: "4",
  Accessories: "4",
  "Boxed items": "4",
  "Items with active defects": "2",
};
test("dashboard shows live copy counts, recent thumbnails and working collection links", async ({
  page,
  context,
}, info) => {
  const identity = await signIn(context),
    data = await fixture("seed-dashboard"),
    errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.emulateMedia({ reducedMotion: "reduce" });
  const response = await page.goto("/app");
  expect(response?.headers()["cache-control"]).toContain("no-store");
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Your collection",
      exact: true,
    }),
  ).toBeVisible();
  for (const [name, value] of Object.entries(stats)) {
    const region = page.getByRole("region", { name, exact: true });
    await expect(region.locator("[data-number-ticker] > .sr-only")).toHaveText(
      value,
    );
    await expect(
      region.locator("[data-number-ticker] > [aria-hidden=true]"),
    ).toHaveText(value);
  }
  const recent = page.getByRole("list", { name: "Recently added copies" });
  await expect(recent.getByRole("listitem")).toHaveCount(8);
  await expect(recent.getByRole("link").first()).toHaveAttribute(
    "href",
    `/app/accessories/${data.newestId}`,
  );
  const photo = recent.getByRole("img", {
    name: "Synthetic recent copy photo",
    exact: true,
  });
  await expect
    .poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBe(300);
  await expect(page.locator("body")).not.toContainText("PRIVATE-NOTE");
  await expect(page.locator("body")).not.toContainText("PRIVATE-SERIAL");
  await expect(page.locator("body")).not.toContainText(identity.email);
  await expect(page.locator("canvas,iframe,video")).toHaveCount(0);
  await page.screenshot({
    path: info.outputPath("dashboard-light.png"),
    fullPage: true,
  });
  await page.getByRole("link", { name: "Browse games", exact: true }).click();
  await expect(page).toHaveURL(/\/app\/collection\?type=game$/);
  await page.goto("/app");
  await recent.getByRole("link").first().click();
  await expect(page).toHaveURL(
    new RegExp(`/app/accessories/${data.newestId}$`),
  );
  expect(errors).toEqual([]);
});
test("dashboard adapts to live motion preferences, narrow dark layouts, zoom and revoked roles", async ({
  page,
  context,
}, info) => {
  await signIn(context, "ADMIN");
  await fixture("seed-dashboard", JSON.stringify({ longTitle: true }));
  await page.setViewportSize({ width: 320, height: 740 });
  await page.emulateMedia({
    reducedMotion: "no-preference",
    colorScheme: "dark",
  });
  await context.addInitScript(() =>
    localStorage.setItem("gemukore-theme", "dark"),
  );
  await page.goto("/app");
  const tickers = page.locator("[data-number-ticker]");
  await expect(tickers.first()).toHaveAttribute(
    "data-ticker-motion",
    "enabled",
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(tickers.first()).toHaveAttribute(
    "data-ticker-motion",
    "disabled",
  );
  await expect(tickers.first().locator("[aria-hidden=true]")).toHaveText("12");
  await expect(page.locator("[data-motion-layout=enabled]")).toHaveCount(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: info.outputPath("dashboard-narrow-dark.png"),
    fullPage: true,
  });
  await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await fixture("update", JSON.stringify({ role: "VIEWER" }));
  await page.reload();
  await expect(page.getByText("Viewer", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("link", { name: /^Add (console|game|accessory)$/ }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Manage console catalog", exact: true }),
  ).toHaveCount(0);
  await fixture("update", JSON.stringify({ enabled: false }));
  await page.reload();
  await expect(page).toHaveURL(/access-denied/);
  await expect(page.locator("[data-number-ticker]")).toHaveCount(0);
});
test("dashboard shows an honest empty collection and refreshes after a copy is removed", async ({
  page,
  context,
}) => {
  await signIn(context, "VIEWER");
  await page.goto("/app");
  await expect(
    page.getByRole("heading", {
      name: "Your collection starts here",
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.locator("[data-number-ticker] > .sr-only")).toHaveText([
    "0",
    "0",
    "0",
    "0",
    "0",
    "0",
  ]);
  await expect(
    page.getByRole("link", { name: "Add your first game", exact: true }),
  ).toHaveCount(0);
  const d = await fixture("seed-dashboard");
  await page.reload();
  await expect(
    page
      .getByRole("region", { name: "Total items", exact: true })
      .locator(".sr-only"),
  ).toHaveText("12");
  await fixture("dashboard-delete-copy", d.newestId);
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/app?*", async (route) => {
    await gate;
    await route.continue();
  });
  try {
    await page
      .getByRole("button", { name: "Refresh overview", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Refreshing…", exact: true }),
    ).toBeDisabled();
    await expect(
      page
        .getByRole("region", { name: "Total items", exact: true })
        .locator(".sr-only"),
    ).toHaveText("12");
  } finally {
    release();
  }
  await expect(
    page
      .getByRole("region", { name: "Total items", exact: true })
      .locator(".sr-only"),
  ).toHaveText("11");
  await expect(
    page
      .getByRole("list", { name: "Recently added copies" })
      .getByRole("link")
      .first(),
  ).not.toHaveAttribute("href", `/app/accessories/${d.newestId}`);
});
test("dashboard remains complete without JavaScript and keeps image failures local", async ({
  browser,
  page,
  context,
}, info) => {
  await signIn(context, "VIEWER");
  const d = await fixture("seed-dashboard");
  await page.route(`**/api/media/private/${d.photoId}`, (route) =>
    route.fulfill({ status: 404, body: "Unavailable" }),
  );
  await page.goto("/app");
  await expect(page.getByText("Unavailable", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("list", { name: "Recently added copies" }).getByRole("link"),
  ).toHaveCount(8);
  const noJs = await browser.newContext({
    baseURL: "https://127.0.0.1:3111",
    ignoreHTTPSErrors: true,
    javaScriptEnabled: false,
    viewport: { width: 320, height: 740 },
  });
  try {
    await signIn(noJs, "VIEWER", "dashboard-nojs@example.com");
    const read = await noJs.newPage();
    await read.goto("/app");
    await expect(
      read.getByRole("region", { name: "Total items", exact: true }),
    ).toBeVisible();
    await expect(
      read
        .locator("[data-number-ticker]")
        .first()
        .locator("[aria-hidden=true]"),
    ).toHaveText("12");
    await expect(
      read
        .getByRole("list", { name: "Recently added copies" })
        .getByRole("link"),
    ).toHaveCount(8);
    await fixture("dashboard-delete-copy", d.newestId);
    await read
      .getByRole("button", { name: "Refresh overview", exact: true })
      .click();
    await expect(
      read
        .getByRole("region", { name: "Total items", exact: true })
        .locator(".sr-only"),
    ).toHaveText("11");
    expect(
      await read.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await read.screenshot({
      path: info.outputPath("dashboard-no-js.png"),
      fullPage: true,
    });
  } finally {
    await noJs.close();
  }
});

test("reference dashboard fits desktop viewports and its carousel reaches every copy", async ({
  page,
  context,
}, info) => {
  await signIn(context, "ADMIN");
  await fixture("seed-dashboard");
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "light" });
  await page.goto("/app");
  await expect(page.locator(".application-shell")).toHaveCSS(
    "border-radius",
    "0px",
  );
  // The desktop rail is expanded on first load (mobile resets it when hidden).
  await page.setViewportSize({ width: 1280, height: 800 });
  if (info.project.name === "mobile-chromium") await page.reload();
  await expect(page.locator(".workspace-rail")).toHaveCSS("width", "240px");
  for (const viewport of [
    { width: 1024, height: 640 },
    { width: 1280, height: 640 },
    { width: 1366, height: 650 },
    { width: 1024, height: 704 },
    { width: 1280, height: 720 },
    { width: 1366, height: 768 },
    { width: 1440, height: 900 },
    { width: 1512, height: 982 },
    { width: 1920, height: 1080 },
    { width: 2560, height: 1440 },
    { width: 3440, height: 1440 },
  ]) {
    await page.setViewportSize(viewport);
    const fit = await page.evaluate(() => ({
      pageHeight: document.documentElement.scrollHeight,
      pageWidth: document.documentElement.scrollWidth,
      height: innerHeight,
      width: innerWidth,
      shell: (() => {
        const { x, y, width, height } = document
          .querySelector(".application-shell")!
          .getBoundingClientRect();
        return { x, y, width, height };
      })(),
      footerBottom: document
        .querySelector(".dashboard-footer")!
        .getBoundingClientRect().bottom,
      statsBottom: document
        .querySelector(".stats-panel")!
        .getBoundingClientRect().bottom,
      heroControlsFit: [
        ...document.querySelectorAll(".hero-tabs, .hero-item-count"),
      ].every((control) => {
        const rect = control.getBoundingClientRect();
        const hero = document
          .querySelector(".collection-hero")!
          .getBoundingClientRect();
        return rect.top >= hero.top && rect.bottom <= hero.bottom;
      }),
    }));
    expect(
      fit.pageHeight,
      `${viewport.width} × ${viewport.height} height`,
    ).toBeLessThanOrEqual(fit.height);
    expect(fit.pageWidth).toBeLessThanOrEqual(fit.width);
    expect(fit.shell).toEqual({
      x: 0,
      y: 0,
      width: fit.width,
      height: fit.height,
    });
    expect(fit.footerBottom).toBeLessThanOrEqual(fit.height);
    expect(fit.statsBottom).toBeLessThanOrEqual(fit.footerBottom);
    expect(
      fit.heroControlsFit,
      `${viewport.width} × ${viewport.height} hero controls`,
    ).toBe(true);
    const sidebar = page.getByRole("complementary", {
      name: "Workspace sidebar",
    });
    await expect(
      sidebar.getByRole("button", { name: "Add item", exact: true }),
    ).toBeInViewport();
    await expect(sidebar).toHaveCSS(
      "width",
      viewport.width >= 1920 ? "288px" : "240px",
    );
    await expect(sidebar.locator(".rail-add-label")).toHaveCSS("opacity", "1");
    const expandedBody = await page.locator(".workspace-body").boundingBox();
    const railBounds = await sidebar.boundingBox();
    expect(expandedBody!.x).toBeGreaterThan(railBounds!.x + railBounds!.width);
    await expect(
      sidebar.getByRole("link", { name: "Public collection", exact: true }),
    ).toBeInViewport();
    await expect(
      sidebar.getByRole("button", { name: "Workspace menu", exact: true }),
    ).toBeInViewport();
    expect(
      await page.evaluate(() => document.documentElement.scrollHeight),
    ).toBe(fit.pageHeight);
    await sidebar
      .getByRole("button", { name: "Workspace menu", exact: true })
      .click();
    await expect(sidebar).toHaveCSS("width", "72px");
    await expect(sidebar.locator(".rail-add-label")).toHaveCSS("opacity", "0");
    const compactBody = await page.locator(".workspace-body").boundingBox();
    expect(compactBody!.width).toBeCloseTo(
      expandedBody!.width + (viewport.width >= 1920 ? 216 : 168),
    );
    await sidebar
      .getByRole("button", { name: "Workspace menu", exact: true })
      .click();
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect
    .poll(() =>
      page
        .locator(".collection-hero-art")
        .evaluate(
          (img: HTMLImageElement) => img.complete && img.naturalWidth > 0,
        ),
    )
    .toBe(true);
  await page.screenshot({
    path: info.outputPath("dashboard-reference-desktop.png"),
    fullPage: true,
  });
  const recent = page.getByRole("list", { name: "Recently added copies" });
  const last = recent.getByRole("link").last();
  const next = page.getByRole("button", {
    name: "Next additions",
    exact: true,
  });
  for (let step = 0; step < 8 && (await next.isEnabled()); step++) {
    await next.click();
    // Let the scroll event update the disabled state before the next click.
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        }),
    );
  }
  await expect(last).toBeInViewport({ ratio: 0.9 });
  await expect(next).toBeDisabled();
  await page
    .getByRole("button", { name: "Previous additions", exact: true })
    .click();
  await expect(next).toBeEnabled();
  await last.focus();
  await expect(last).toBeInViewport({ ratio: 0.9 });
  await expect(page.locator(".dashboard-enter").first()).toHaveCSS(
    "animation-name",
    "none",
  );
  await expect(page.locator(".stats-orbit")).toHaveCSS(
    "animation-name",
    "none",
  );
  await page.screenshot({
    path: info.outputPath("dashboard-dock-expanded.png"),
    fullPage: true,
  });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  // Sample both labels during the same collapse frame to catch instant hiding.
  const fading = await page.evaluate(async () => {
    document.querySelector<HTMLButtonElement>(".rail-menu-button")!.click();
    // Sample the middle of the actual fade, after React has committed the
    // toggle. A fixed wall-clock delay can run before the first frame on a
    // busy browser host and mistake an unstarted animation for a regression.
    const deadline = performance.now() + 1000;
    let values: number[];
    do {
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => resolve()),
      );
      values = [".rail-add-label", ".rail-link-title"].map((selector) =>
        Number(getComputedStyle(document.querySelector(selector)!).opacity),
      );
      if (values[1] > 0.2 && values[1] < 0.8) return values;
    } while (performance.now() < deadline);
    return values;
  });
  expect(fading[0]).toBeGreaterThan(0);
  expect(fading[0]).toBeLessThan(1);
  expect(Math.abs(fading[0] - fading[1])).toBeLessThan(0.1);
  await expect(page.locator(".rail-add-label")).toHaveCSS("opacity", "0");
  await page
    .getByRole("button", { name: "Workspace menu", exact: true })
    .click();
  await expect(page.locator(".rail-add-label")).toHaveCSS("opacity", "1");
  await page.getByRole("button", { name: "Add item", exact: true }).click();
  await expect(
    page.getByRole("menuitem", { name: "Add console", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("menuitem", { name: "Add game", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("menuitem", { name: "Add accessory", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Add item", exact: true }),
  ).toBeFocused();
  await expect(page.locator(".workspace-rail")).toHaveAttribute(
    "data-expanded",
    "true",
  );
  await page
    .getByRole("button", { name: "Workspace menu", exact: true })
    .click();
});
