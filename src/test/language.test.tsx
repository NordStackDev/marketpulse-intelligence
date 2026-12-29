import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { LanguagePicker } from "@/components/market/language-picker";
import { DevelopmentNotice } from "@/components/market/development-notice";
import { initializeLanguage, selectLanguage, translate } from "@/lib/language";
import { formatNumber, formatPeriod, formatCompact } from "@/lib/format";
import { daysOff } from "@/lib/holidays";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  selectLanguage("en");
  localStorage.removeItem("mpai-language");
});
it("updates the app without remounting forms and remembers a manual choice", () => {
  render(
    <>
      <LanguagePicker />
      <DevelopmentNotice />
      <input aria-label="draft" />
    </>,
  );
  fireEvent.change(screen.getByLabelText("draft"), { target: { value: "abc" } });
  fireEvent.change(screen.getByLabelText("Language"), { target: { value: "da" } });
  expect(screen.getByLabelText("Sprog")).toHaveValue("da");
  expect(screen.getByLabelText("draft")).toHaveValue("abc");
  expect(screen.getByText("MarketPulse AI er under udvikling.")).toBeInTheDocument();
  expect(localStorage.getItem("mpai-language")).toBe("da");
  expect(document.documentElement.lang).toBe("da");
  fireEvent.change(screen.getByLabelText("Sprog"), { target: { value: "en" } });
  expect(screen.getByText("MarketPulse AI is under development.")).toBeInTheDocument();
});
it("defaults to Danish for a Danish browser and respects the explicit override", () => {
  vi.spyOn(navigator, "language", "get").mockReturnValue("da-DK");
  const stop = initializeLanguage();
  expect(translate("Settings")).toBe("Indstillinger");
  stop();
  selectLanguage("en");
  initializeLanguage()();
  expect(translate("Settings")).toBe("Settings");
});
it("formats Danish numbers, quarters, holidays, errors and preserves unknown data", () => {
  selectLanguage("da");
  expect(formatNumber(12345.6)).toBe("12.345,6");
  expect(formatCompact(518000)).toBe("518.000");
  expect(formatPeriod("2026 Q3")).toBe("3. kvt. 2026");
  expect(
    daysOff([{ date: "2027-01-01", name: "New Year's Day" }], new Date("2026-12-30"))[0]?.name,
  ).toBe("Nytårsdag");
  expect(translate("Conflicting snapshot on line 21.")).toContain("linje 21");
  expect(translate("Customer name")).toBe("Customer name");
});
