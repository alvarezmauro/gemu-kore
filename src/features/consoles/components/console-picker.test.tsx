import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ConsolePicker } from "./console-picker";
import type { ConsoleChoices, ConsoleResult } from "../contracts";

type Choice = { id: string; name: string };
it("places the current and total page count between the page arrows", () => {
  HTMLElement.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  render(
    <ConsolePicker
      label="console"
      choices={{ ...initial, totalPages: 3, hasMore: true }}
      search={vi.fn()}
      choose={vi.fn()}
      detail={() => ""}
      footerActions={
        <>
          <button>Cancel</button>
          <button>Continue</button>
        </>
      }
    />,
  );
  const previous = screen.getByRole("button", { name: "Previous page" });
  const next = screen.getByRole("button", { name: "Next page" });
  expect(previous.nextElementSibling).toHaveTextContent("Page 1 / 3");
  expect(previous.nextElementSibling?.nextElementSibling).toBe(next);
  expect(
    screen.getByRole("button", { name: "Cancel" }).nextElementSibling,
  ).toBe(screen.getByRole("button", { name: "Continue" }));
});
const initial = {
  items: [{ id: "initial", name: "Initial console" }],
  page: 0,
  totalPages: 1,
  hasMore: false,
};
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
it("keeps a visual marker on the chosen item independently of keyboard focus", () => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  HTMLElement.prototype.scrollIntoView = vi.fn();
  render(
    <ConsolePicker
      label="console"
      choices={{
        ...initial,
        items: [...initial.items, { id: "other", name: "Other console" }],
      }}
      selectedId="initial"
      search={vi.fn()}
      choose={vi.fn()}
      detail={() => ""}
    />,
  );
  const chosen = screen.getByRole("option", { name: /Initial console/ });
  const other = screen.getByRole("option", { name: /Other console/ });
  fireEvent.mouseMove(other);
  expect(chosen).toHaveAttribute("aria-current", "true");
  expect(chosen).toHaveClass("ring-primary");
  expect(chosen.querySelector("svg.lucide-check")).not.toBeNull();
  expect(other).not.toHaveAttribute("aria-current");
  expect(screen.queryByText(/· Selected/)).not.toBeInTheDocument();
});
function mount(
  search: (
    query: string,
    page: number,
  ) => Promise<ConsoleResult<ConsoleChoices<Choice>>>,
) {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  HTMLElement.prototype.scrollIntoView = vi.fn();
  render(
    <ConsolePicker
      label="console"
      choices={initial}
      search={search}
      choose={vi.fn()}
      detail={() => ""}
    />,
  );
  return screen.getByRole("combobox");
}
async function tick(ms: number) {
  await act(async () => {
    vi.advanceTimersByTime(ms);
  });
}

it("debounces from three characters, replaces pending typing, and resets when cleared", async () => {
  vi.useFakeTimers();
  const search = vi.fn().mockResolvedValue({
    status: "success",
    data: {
      items: [{ id: "sega", name: "SEGA result" }],
      page: 0,
      totalPages: 1,
      hasMore: false,
    },
  });
  const input = mount(search);
  fireEvent.change(input, { target: { value: "Se" } });
  await tick(400);
  expect(search).not.toHaveBeenCalled();
  fireEvent.change(input, { target: { value: "Seg" } });
  await tick(200);
  fireEvent.change(input, { target: { value: "Sega" } });
  await tick(299);
  expect(search).not.toHaveBeenCalled();
  await tick(1);
  expect(search).toHaveBeenCalledExactlyOnceWith("Sega", 0);
  expect(screen.getByText("SEGA result")).toBeVisible();
  fireEvent.change(input, { target: { value: "" } });
  await tick(400);
  expect(screen.getByText("Initial console")).toBeVisible();
  expect(search).toHaveBeenCalledTimes(1);
});

it("keeps typing enabled and ignores an older response arriving after a newer query", async () => {
  vi.useFakeTimers();
  let oldResolve!: (value: ConsoleResult<ConsoleChoices<Choice>>) => void;
  const search = vi
    .fn()
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          oldResolve = resolve;
        }),
    )
    .mockResolvedValue({
      status: "success",
      data: {
        items: [{ id: "new", name: "Newest result" }],
        page: 0,
        totalPages: 1,
        hasMore: false,
      },
    });
  const input = mount(search);
  const visibleResult = screen.getByRole("option", { name: /Initial console/ });
  fireEvent.change(input, { target: { value: "Seg" } });
  await tick(300);
  expect(input).not.toHaveAttribute("readonly");
  expect(screen.getByRole("option", { name: /Initial console/ })).toBe(
    visibleResult,
  );
  expect(visibleResult).not.toHaveAttribute("aria-disabled", "true");
  expect(visibleResult).not.toHaveAttribute("data-disabled", "true");
  fireEvent.change(input, { target: { value: "Sega" } });
  await tick(300);
  await act(async () => {
    oldResolve({
      status: "success",
      data: {
        items: [{ id: "old", name: "Outdated result" }],
        page: 0,
        totalPages: 1,
        hasMore: false,
      },
    });
  });
  expect(screen.getByText("Newest result")).toBeVisible();
  expect(screen.queryByText("Outdated result")).not.toBeInTheDocument();
});
