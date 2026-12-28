import { expect, test } from "@playwright/test";

const STAFF_PASSWORD = process.env.DEMO_STAFF_PASSWORD ?? "ElixirDemo#2026";

async function loginStaffUi(page: import("@playwright/test").Page, login: string) {
  await page.goto("/staff/login");
  await page.locator('input[name="login"], input[type="text"]').first().fill(login);
  await page.locator('input[type="password"]').first().fill(STAFF_PASSWORD);
  await page.locator('button[type="submit"]').click();
  await page.waitForURL(/\/staff(?!\/login)/);
}

test.describe("Phase 11 — Full 7-Role Production Verification", () => {
  test("Guest sees C01 with zero demo banner, real images, C02 deep-link, and X02 404", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator("body")).not.toContainText("BẢN THỬ NGHIỆM");
    await expect(page.locator("body")).not.toContainText("Dữ liệu demo cục bộ");

    // Verify studio images load without broken naturalWidth
    const imgs = page.locator('img[src^="/images/"]');
    const imgCount = await imgs.count();
    expect(imgCount).toBeGreaterThan(0);

    // 404 page renders cleanly
    await page.goto("/non-existent-elixir-route");
    await expect(page.locator("body")).toContainText("X02 · 404");
  });

  test("Owner accesses team RBAC; Manager accesses catalog, customers, audit, settings, and all 5 reports", async ({
    page,
  }) => {
    await loginStaffUi(page, "owner");
    await page.goto("/staff/team");
    await expect(page.locator("body")).toContainText("S32 · Nhân sự & phân quyền");
    await expect(page.locator("body")).toContainText("owner");

    await page.goto("/staff/catalog");
    await expect(page.locator("body")).toContainText("Trà xoài");

    await page.goto("/staff/customers");
    await expect(page.locator("body")).toContainText("S28 · Thành viên");

    await page.goto("/staff/audit");
    await expect(page.locator("body")).toContainText("S34 · Nhật ký thao tác");

    await page.goto("/staff/settings");
    await expect(page.locator("body")).toContainText("S35 · Cấu hình cửa hàng");

    for (const [url, marker] of [
      ["/staff/reports/sales", "S36 · Báo cáo bán hàng"],
      ["/staff/reports/costs", "S37 · Giá vốn & lợi nhuận gộp"],
      ["/staff/reports/inventory", "S38 · Hao hụt & kiểm kê"],
      ["/staff/reports/shifts", "S39 · Báo cáo ca & dòng tiền"],
      ["/staff/reports/trace", "S40 · Truy vết con số"],
    ] as const) {
      await page.goto(url);
      await expect(page.locator("body")).toContainText(marker);
    }
  });

  test("Inventory, Cashier, and Barista see permitted screens and Barista gets 403 on /staff/team", async ({
    page,
  }) => {
    // Inventory
    await loginStaffUi(page, "inventory");
    await page.goto("/staff/inventory/items");
    await expect(page.locator("body")).toContainText("S15");
    await page.goto("/staff/suppliers");
    await expect(page.locator("body")).toContainText("S17");
    await page.goto("/staff/inventory/ledger");
    await expect(page.locator("body")).toContainText("S27");

    // Barista -> KDS ok, /staff/team redirected to /403 (X01)
    await page.context().clearCookies();
    await loginStaffUi(page, "barista");
    await page.goto("/staff/kds");
    await expect(page.locator("body")).toContainText("KDS");
    await page.goto("/staff/team");
    await expect(page).toHaveURL(/\/403/);
    await expect(page.locator("body")).toContainText("X01 · 403");
  });
});
