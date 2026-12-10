import { expect, test } from "@playwright/test";

// Runs against the static export (npm run build first). See playwright.config.ts.

test.beforeEach(async ({ context }) => {
  // Spec §11: no location permission is ever requested.
  await context.addInitScript(() => {
    const fail = () => {
      (window as unknown as { __geo: boolean }).__geo = true;
    };
    Object.defineProperty(navigator, "geolocation", {
      value: { getCurrentPosition: fail, watchPosition: fail, clearWatch: () => {} },
    });
  });
});

async function pick(page: import("@playwright/test").Page, label: RegExp, text: string, option: RegExp) {
  const box = page.getByRole("combobox", { name: label });
  await box.click();
  await box.fill(text);
  await page.getByRole("option", { name: option }).first().click();
}

test("plan Mo Chit → Suvarnabhumi, change rider, survive reload", async ({ page, isMobile }) => {
  await page.goto("/en/");
  await pick(page, /where are you now/i, "หมอชิต", /Mo Chit/);
  await pick(page, /where are you going/i, "airport", /Suvarnabhumi/);

  await expect(page).toHaveURL(/from=mo-chit-n8-bl13&to=suvarnabhumi-a1/);
  const total = page.getByTestId("fare-total").locator("visible=true");
  await expect(total).toHaveText(/^฿\d+$/);
  const standard = await total.textContent();

  // Route: BTS N8 → N2, change at Phaya Thai, ARL → A1
  const trip = page.locator("aside");
  await expect(trip.getByText("Airport Rail Link").locator("visible=true").first()).toBeVisible();
  await expect(trip.getByText(/Phaya Thai/).locator("visible=true").first()).toBeVisible();

  if (isMobile) await page.getByRole("button", { name: /back to search/i }).click();
  await page.getByRole("button", { name: "Senior" }).click();
  await expect(page).toHaveURL(/rider=senior/);
  if (isMobile) await page.getByRole("combobox", { name: /where are you going/i }).press("Escape");
  const senior = await page.getByTestId("fare-total").locator("visible=true").textContent();
  expect(senior).not.toBe(standard);

  // Rider is remembered without the query string.
  await page.goto("/en/?from=mo-chit-n8-bl13&to=suvarnabhumi-a1");
  await expect(page.getByTestId("fare-total").locator("visible=true")).toHaveText(senior!);

  expect(await page.evaluate(() => (window as unknown as { __geo?: boolean }).__geo)).toBeFalsy();
});

test("the fare date picks the fare file in force on that date", async ({ page }) => {
  // MRT Blue's current table starts 3 Jul 2026; before that date there is no Blue fare in the data.
  await page.goto("/en/?from=lat-phrao-bl15-yl01&to=bl28&rider=standard");
  await expect(page.getByTestId("fare-total").locator("visible=true")).toHaveText(/^฿\d+$/);
  await page.goto("/en/?from=lat-phrao-bl15-yl01&to=bl28&rider=standard&date=2026-06-01");
  await expect(page.getByText("Fare not available").locator("visible=true").first()).toBeVisible();
});

test("Thai language and diagram view", async ({ page }) => {
  await page.goto("/th/?from=siam-cen&to=A1&view=diagram");
  await expect(page.locator("html")).toHaveAttribute("lang", "th");
  await expect(page.getByRole("img", { name: "แผนที่รถไฟฟ้า" })).toBeVisible();
  await expect(page.getByRole("img", { name: "แผนที่รถไฟฟ้า" })).toContainText("สุวรรณภูมิ");
});

test("route page is complete HTML without JavaScript", async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto("/en/route/mo-chit-n8-bl13-to-suvarnabhumi-a1/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Mo Chit (N8, BL13) to Suvarnabhumi (A1)");
  await expect(page.getByText(/Walk to the Airport Rail Link at Phaya Thai/)).toBeVisible();
  await expect(page.getByRole("table")).toContainText("Senior");
  await ctx.close();
});
