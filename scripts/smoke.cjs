// Run against an isolated development server with the test CSV loaded.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
async function run() {
  const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || undefined });
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(9000);
    page.on("pageerror", (error) => console.error(error.message));
    const base = process.env.SMOKE_URL || "http://localhost:8080";
    if (process.env.CHECK_CSV || process.env.CHECK_MANUAL) {
      await page.route("**/*", (route) => {
        const request = route.request();
        const local = ["localhost", "127.0.0.1"].includes(new URL(request.url()).hostname);
        const allowed =
          request.method() !== "POST" ||
          request.headers()["x-organization-id"] === "00000000-0000-4000-8000-000000000002";
        return local && allowed ? route.continue() : route.abort();
      });
    }
    try {
      await page.goto(base);
      if (process.env.CHECK_LOGIN) {
        await page.getByLabel("Password").waitFor();
        console.log("Login visible");
        return;
      }
      if (process.env.CHECK_MANUAL) {
        await page.goto(base + "/competitors");
        await page.setViewportSize({ width: 375, height: 812 });
        const click = async (name) => page.getByRole("button", { name, exact: true }).click();
        const fill = async (name, value) => page.locator('input[name="' + name + '"]').fill(value);
        const choose = async (name, value) =>
          page.locator('select[name="' + name + '"]').selectOption(value);
        await click("Add offer");
        await choose("competitor", "Hertz");
        await fill("observed_at", "2026-12-23T09:00");
        await fill("total", "1200");
        await choose("location", "Billund Airport");
        await choose("return_location", "Billund Airport");
        await fill("pickup", "2027-01-03T10:00");
        await fill("dropoff", "2027-01-06T10:00");
        await choose("category", "Economy");
        await fill("insurance", "Standard");
        await fill("mileage", "Unlimited");
        await fill("cancellation", "Flexible");
        await choose("taxes_included", "Yes");
        await choose("fees_included", "Yes");
        await click("Review offer");
        await click("Edit");
        await click("Review offer");
        await click("Save offer");
        await page.getByText("Observation history").waitFor();
        await click("Add offer");
        await choose("competitor", "Avis");
        await fill("observed_at", "2026-12-23T09:15");
        await fill("total", "1000");
        await click("Review offer");
        await click("Save offer");
        await page.waitForURL(/competitor=Avis/);
        await page.locator(".kpi-value").filter({ hasText: "-200" }).waitFor();
        await page.reload();
        await page.locator(".kpi-value").filter({ hasText: "-200" }).waitFor();
        assert.equal(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          true,
        );
        await click("All competitors");
        await click("Hertz");
        await page.locator(".kpi-value").filter({ hasText: "+200" }).waitFor();
        await page.goto(base + "/data-sources");
        await page.locator("tbody tr").first().waitFor();
        assert.equal(await page.getByText("manual", { exact: true }).count(), 2);
        console.log("Manual price entry, shared terms, peer gaps, URL state and audit passed");
        return;
      }
      if (process.env.CHECK_CSV) {
        assert.ok(["localhost", "127.0.0.1"].includes(new URL(base).hostname));
        await page.getByText("No price observations yet").waitFor();
        await page.getByRole("link", { name: "Import prices from CSV" }).click();
        await page.setViewportSize({ width: 375, height: 812 });
        const choose = page.getByLabel("Choose a price file");
        const template = page.waitForEvent("download");
        await page.getByText("Download CSV template").click();
        const header = require("node:fs")
          .readFileSync(await (await template).path(), "utf8")
          .trim();
        const fixture = require("node:fs").readFileSync("backend/tests/sample.csv", "utf8");
        assert.equal(header, fixture.split(/\r?\n/)[0]);
        await choose.setInputFiles({
          name: "invalid.csv",
          mimeType: "text/csv",
          buffer: Buffer.from(fixture.replace("Hertz", "Invalid")),
        });
        await page.getByText(/Unknown competitor/).waitFor();
        assert.equal(await page.getByRole("button", { name: /^Import / }).count(), 0);
        await page.getByText("Remove file").click();
        await choose.setInputFiles("backend/tests/sample.csv");
        const save = page.getByRole("button", { name: "Import 210 new observations" });
        await save.waitFor();
        await page.getByText("No imports yet.").waitFor();
        assert.equal(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          true,
        );
        await save.click();
        await page.getByText(/210 new observations saved/).waitFor();
        await page.getByText("completed").waitFor();
        await page.getByText("Import another file").click();
        await choose.setInputFiles("backend/tests/sample.csv");
        await page.getByText("210 duplicates").waitFor();
        await page.setViewportSize({ width: 1280, height: 820 });
        await page.getByRole("link", { name: "Overview", exact: true }).click();
        console.log("CSV template, validation, preview, confirmation and deduplication passed");
      }
      await page.locator("tbody tr").first().waitFor();
      assert.equal(await page.locator("tbody tr").count(), 5);
      for (const [label, option] of [
        ["Location", "Copenhagen Airport"],
        ["Vehicle category", "Economy"],
        ["Competitor", "Hertz"],
        ["Date range", "Last 7 days"],
      ]) {
        await page.getByLabel(label, { exact: true }).click();
        await page.getByRole("option", { name: option, exact: true }).click();
        await page.waitForURL(
          (url) =>
            url.searchParams
              .get(
                {
                  Location: "location",
                  "Vehicle category": "category",
                  Competitor: "competitor",
                  "Date range": "range",
                }[label],
              )
              ?.replaceAll('"', "") === (label === "Date range" ? "7" : option),
        );
        await page.locator("tbody tr").first().waitFor();
      }
      await page.getByRole("link", { name: "Competitors", exact: true }).click();
      await page.getByRole("heading", { name: "Competitors", exact: true }).waitFor();
      await page.setViewportSize({ width: 390, height: 844 });
      await page.reload();
      await page.locator("tbody tr").first().waitFor();
      assert.equal(await page.locator("tbody tr").count(), 7);
      assert.match(await page.locator("tbody").innerText(), /1,200/);
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        true,
      );
      await page.goto(base + "/data-sources");
      await page.locator("tbody tr").first().waitFor();
      assert.match(await page.locator("tbody").innerText(), /completed/);
      console.log("Dashboard, navigation, URL filters and mobile reload passed");
    } catch (error) {
      console.error((await page.locator("body").innerText()).slice(0, 800));
      throw error;
    }
  } finally {
    await browser.close();
  }
}
run().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
