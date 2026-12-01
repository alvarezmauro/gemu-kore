import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { DashboardUnavailable } from "./dashboard-unavailable";
vi.mock("@/features/auth/components/sign-out-button", () => ({
  SignOutButton: () => <button>Sign out</button>,
}));
it("shows a retry without presenting failed counts as an empty collection", () => {
  const { container } = render(<DashboardUnavailable />);
  expect(
    screen.getByRole("heading", { name: "Overview unavailable" }),
  ).toBeVisible();
  expect(screen.getByRole("link", { name: "Try again" })).toHaveAttribute(
    "href",
    "/app",
  );
  expect(container.querySelector("[data-number-ticker]")).toBeNull();
  expect(
    screen.queryByText("Your collection starts here"),
  ).not.toBeInTheDocument();
});

it("keeps an unavailable page inside the persistent workspace landmarks", () => {
  const { container } = render(
    <>
      <header>Workspace header</header>
      <main id="main-content">
        <DashboardUnavailable embedded />
      </main>
    </>,
  );
  expect(screen.getAllByRole("main")).toHaveLength(1);
  expect(container.querySelectorAll("header")).toHaveLength(1);
  expect(container.querySelectorAll("#main-content")).toHaveLength(1);
  expect(
    screen.getByRole("heading", { name: "Overview unavailable" }),
  ).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Sign out" }),
  ).not.toBeInTheDocument();
});
