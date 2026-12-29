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
    try {
      await page.goto(base);
      if (process.env.CHECK_LOGIN) {
        await page.getByLabel("Password").waitFor();
        console.log("Login visible");
        return;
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
      assert.equal(await page.locator("tbody tr").count(), 1);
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
