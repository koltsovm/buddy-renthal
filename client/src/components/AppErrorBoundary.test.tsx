import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AppErrorBoundary } from "./AppErrorBoundary";
import { ErrorFallback } from "./ui/ErrorFallback";

function Bomb(): never {
  throw new Error("boom");
}

describe("AppErrorBoundary", () => {
  let consoleError: ReturnType<typeof vi.spyOn>;
  const originalLocation = window.location;
  const reload = vi.fn();
  const assign = vi.fn();

  beforeEach(() => {
    consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...originalLocation, reload, assign },
    });
  });

  afterEach(() => {
    cleanup();
    consoleError.mockRestore();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: originalLocation,
    });
    reload.mockReset();
    assign.mockReset();
  });

  it("renders children when nothing throws", () => {
    render(
      <AppErrorBoundary>
        <p>content</p>
      </AppErrorBoundary>,
    );

    expect(screen.getByText("content")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("renders the fallback with recovery buttons when a child throws", () => {
    render(
      <AppErrorBoundary>
        <Bomb />
      </AppErrorBoundary>,
    );

    expect(screen.getByRole("alert")).toBeTruthy();
    expect(
      screen.getByRole("heading", { name: "Что-то пошло не так" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Обновить страницу" }),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "На главную" })).toBeTruthy();
  });

  it("logs the error with a prefix", () => {
    render(
      <AppErrorBoundary>
        <Bomb />
      </AppErrorBoundary>,
    );

    expect(consoleError).toHaveBeenCalledWith(
      "[AppErrorBoundary]",
      expect.objectContaining({ message: "boom" }),
      expect.any(String),
    );
  });

  it("reloads the page and navigates home from the buttons", () => {
    render(
      <AppErrorBoundary>
        <Bomb />
      </AppErrorBoundary>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Обновить страницу" }));
    expect(reload).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "На главную" }));
    expect(assign).toHaveBeenCalledWith("/");
  });
});

describe("ErrorFallback details", () => {
  const resetErrorBoundary = vi.fn();

  afterEach(cleanup);

  it("shows the error message when details are enabled", () => {
    render(
      <ErrorFallback
        error={new Error("boom")}
        resetErrorBoundary={resetErrorBoundary}
        showDetails
      />,
    );

    expect(screen.getByText("boom")).toBeTruthy();
  });

  it("hides the error message when details are disabled", () => {
    render(
      <ErrorFallback
        error={new Error("boom")}
        resetErrorBoundary={resetErrorBoundary}
        showDetails={false}
      />,
    );

    expect(screen.queryByText("boom")).toBeNull();
  });
});
