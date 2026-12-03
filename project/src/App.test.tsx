// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import App from "@/App";

describe("App — Explain availability button visibility", () => {
  it("hides the Explain button when the result is EMPTY_INPUT", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /check availability/i }));
    expect(screen.getByText(/Unavailable/i)).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: /explain availability/i }),
    ).toBeNull();
  });
});
