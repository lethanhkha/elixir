import { expect, test } from "@playwright/test";

test.describe("Elixir Release B — Production, Waste, Stock Count, Loss Reports & S40 Traceability", () => {
  test("executes production batch, waste, locked stock count post, loss breakdown report, and S40 trace", async ({
    page,
  }) => {
    // 1. Manager login
    await page.goto("/staff/login");
    await page.getByLabel("Tên đăng nhập").fill("manager");
    await page.getByLabel("Mật khẩu").fill("ElixirDemo#2026");
    await page.getByRole("button", { name: /Đăng nhập nội bộ/i }).click();
    await expect(page).toHaveURL(/\/staff$/);

    // 2. Production batch (S19) from LOT-MANGO-01
    await page.goto("/staff/inventory");
    await page.getByRole("button", { name: /Sơ chế \(S19\)/i }).click();
    await page.getByRole("button", { name: "Chốt mẻ sơ chế" }).click();
    await expect(page.getByText(/Đã ghi mẻ sơ chế/i)).toBeVisible();

    // 3. Waste (S20)
    await page.getByRole("button", { name: /Hủy hàng \(S20\)/i }).click();
    await page.getByRole("button", { name: /Duyệt & Hủy nguyên liệu/i }).click();
    await expect(page.getByText(/Đã hủy/i)).toBeVisible();

    // 4. Stock count lock -> submit -> post (S21-S22)
    await page.getByRole("button", { name: /Kiểm kê \(S21–S22\)/i }).click();
    await page.getByRole("button", { name: "Bắt đầu kiểm kê" }).click();
    await expect(page.getByText(/Đã khóa lô & bắt đầu phiên kiểm kê/i)).toBeVisible();
    await page.getByRole("button", { name: "Gửi số đếm" }).first().click();
    await expect(page.getByText(/Đã ghi nhận số lượng kiểm đếm/i)).toBeVisible();
    await page.getByRole("button", { name: /Duyệt & Chốt kiểm kê/i }).first().click();
    await expect(page.getByText(/Đã chốt phiên kiểm kê/i)).toBeVisible();

    // 5. Reports loss breakdown & after-loss KPI
    await page.goto("/staff/reports");
    await expect(page.getByTestId("loss-breakdown")).toBeVisible();
    await expect(page.getByTestId("kpi-after-loss")).toContainText("Sau tổn thất");

    // 6. Traceability S40 from an existing order
    await page.goto("/staff/orders");
    const firstOrderLink = page.locator("a[href^='/staff/orders/']").first();
    await expect(firstOrderLink).toBeVisible();
    await firstOrderLink.click();
    await page.getByRole("link", { name: "Truy vết S40" }).first().click();
    await expect(page).toHaveURL(/\/staff\/trace\/[0-9a-f-]+$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("S40");
  });
});
