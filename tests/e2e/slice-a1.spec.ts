import { expect, test } from "@playwright/test";

test.describe("Elixir Slice A1 — C01, C02 & S01 End-to-End", () => {
  test("C01 home renders 3-slide Flavor Burst, switches slides, and links to /menu", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Bật vị, đổi mood",
    );

    await page.getByRole("button", { name: "Slide tiếp theo" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Đậm cà phê, dịu vị sữa",
    );

    await page.getByRole("link", { name: /Đặt món ngay/i }).click();
    await expect(page).toHaveURL(/\/menu$/);
  });

  test("C02 menu loads 24 real products, searches without diacritics, persists cart across reload, and has no overflow at 360px", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("/menu");

    // 24 seeded products rendered
    await expect(page.locator("[data-testid^='product-card-']")).toHaveCount(
      24,
    );

    // Diacritic-insensitive search
    const searchInput = page.getByRole("searchbox", {
      name: "Tìm kiếm đồ uống",
    });
    await searchInput.fill("tra xoai");
    await expect(page.locator("[data-testid^='product-card-']")).toHaveCount(1);
    await expect(page.getByText("Trà xoài")).toBeVisible();

    // Customize Trà xoài L (45.000đ) + Topping (+5.000đ) = 50.000đ
    await page
      .locator("[data-testid='product-card-DRINK-MANGO']")
      .getByRole("button", { name: /Chọn món/i })
      .click();

    await page.getByRole("button", { name: /Size L/i }).click();
    await page.getByRole("button", { name: /Thêm topping/i }).click();
    await page.getByRole("button", { name: /Thêm vào giỏ/i }).click();

    const cartBar = page.getByTestId("quick-cart-bar");
    await expect(cartBar).toContainText("50.000đ");

    // Clear search and verify zero horizontal overflow at 360px
    await page.getByRole("button", { name: "Xóa từ khóa" }).click();
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(hasOverflow).toBe(false);

    // Cart persists after reload
    await page.reload();
    await expect(page.getByTestId("quick-cart-bar")).toContainText("50.000đ");
  });

  test("S01 staff login rejects bad password, logs in cashier, persists across reload, and logs out via CSRF", async ({
    page,
  }) => {
    await page.goto("/staff/login");

    await page.getByLabel("Tên đăng nhập").fill("cashier");
    await page.getByLabel("Mật khẩu").fill("wrong-pass");
    await page.getByRole("button", { name: /Đăng nhập nội bộ/i }).click();

    await expect(page.getByRole("alert")).toContainText(
      "Tên đăng nhập hoặc mật khẩu không đúng.",
    );

    await page.getByLabel("Mật khẩu").fill("ElixirDemo#2026");
    await page.getByRole("button", { name: /Đăng nhập nội bộ/i }).click();

    await expect(page).toHaveURL(/\/staff$/);
    await expect(page.getByText("Thu Hà (Thu ngân)")).toBeVisible();

    await page.reload();
    await expect(page).toHaveURL(/\/staff$/);
    await expect(page.getByText("Thu Hà (Thu ngân)")).toBeVisible();

    await page.getByRole("button", { name: "Đăng xuất" }).click();
    await expect(page).toHaveURL(/\/staff\/login$/);
  });
});
