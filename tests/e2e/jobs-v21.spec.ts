import { test, expect } from "@playwright/test";
test("compact jobs discovery, URL persistence and filter keyboard controls", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const width of [375, 390, 430, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/jobs?category=Mining&company=Thiess");
    const search = page.getByRole("searchbox", { name: "Search jobs" });
    await expect(search).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Filters (2)", exact: true }),
    ).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page
      .getByRole("button", { name: "Filters (2)", exact: true })
      .click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByLabel("Company", { exact: true })).toHaveValue(
      "Thiess",
    );
    for (const control of await page
      .getByRole("dialog")
      .locator("input,select")
      .all())
      expect(
        await control.evaluate((e) => parseFloat(getComputedStyle(e).fontSize)),
      ).toBeGreaterThanOrEqual(16);
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <=
          document.documentElement.clientWidth,
      ),
    ).toBe(true);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.getByRole("button", { name: "All Jobs", exact: true }).click();
    await expect(page).toHaveURL(/category=&/);
  }
  expect(errors).toEqual([]);
});
