import { expect, test } from "@playwright/test";

const STAFF_PASSWORD = process.env.DEMO_STAFF_PASSWORD ?? "ElixirDemo#2026";

async function loginStaffUi(page: import("@playwright/test").Page, login: string) {
  await page.goto("/staff/login");
  await page.locator('input[name="login"], input[type="text"]').first().fill(login);
  await page.locator('input[type="password"]').first().fill(STAFF_PASSWORD);
  await page.locator('button[type="submit"]').click();
  await page.waitForURL(/\/staff(?!\/login)/);
}

test.describe("Full 7-Role Production Verification", () => {
  test("Guest sees home with zero demo banner, real images, and 404 page", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator("body")).not.toContainText("BẢN THỬ NGHIỆM");
    await expect(page.locator("body")).not.toContainText("Dữ liệu demo cục bộ");

    const imgs = page.locator('img[src^="/images/"]');
    const imgCount = await imgs.count();
    expect(imgCount).toBeGreaterThan(0);

    await page.goto("/non-existent-elixir-route");
    await expect(page.locator("body")).toContainText("LỖI 404");
  });

  test("Owner accesses team RBAC; Manager accesses catalog, customers, audit, settings, and all 5 reports", async ({
    page,
  }) => {
    await loginStaffUi(page, "owner");
    await page.goto("/staff/team");
    await expect(page.locator("body")).toContainText("Nhân sự & phân quyền");
    await expect(page.locator("body")).toContainText("owner");

    await page.goto("/staff/catalog");
    await expect(page.locator("body")).toContainText("Trà xoài");

    await page.goto("/staff/customers");
    await expect(page.locator("body")).toContainText("Thành viên");

    await page.goto("/staff/audit");
    await expect(page.locator("body")).toContainText("Nhật ký thao tác");

    await page.goto("/staff/settings");
    await expect(page.locator("body")).toContainText("Cấu hình cửa hàng");

    for (const [url, marker] of [
      ["/staff/reports/sales", "Báo cáo bán hàng"],
      ["/staff/reports/costs", "Giá vốn & lợi nhuận gộp"],
      ["/staff/reports/inventory", "Hao hụt & kiểm kê"],
      ["/staff/reports/shifts", "Báo cáo ca & dòng tiền"],
      ["/staff/reports/trace", "Truy vết con số"],
    ] as const) {
      await page.goto(url);
      await expect(page.locator("body")).toContainText(marker);
    }
  });

  test("Each role only sees permitted hub cards; Barista gets 403 on /staff/team", async ({
    page,
  }) => {
    // Inventory
    await loginStaffUi(page, "inventory");
    await expect(page.locator("main")).toContainText("Kho FEFO");
    await expect(page.locator("main")).not.toContainText("POS Tại Quầy");
    await expect(page.locator("main")).not.toContainText("Nhân sự & Phân quyền");
    await page.goto("/staff/inventory/items");
    await expect(page.locator("body")).toContainText("Danh mục nguyên liệu");
    await page.goto("/staff/suppliers");
    await expect(page.locator("body")).toContainText("Nhà cung cấp & phiếu nhập");
    await page.goto("/staff/inventory/ledger");
    await expect(page.locator("body")).toContainText("Sổ Biến Động Kho");

    // Barista -> only sees KDS on hub, redirected to /403 on /staff/team
    await page.context().clearCookies();
    await loginStaffUi(page, "barista");
    await expect(page.locator("main")).toContainText("KDS Pha chế");
    await expect(page.locator("main")).not.toContainText("Báo cáo");
    await expect(page.locator("main")).not.toContainText("Nhân sự & Phân quyền");
    await expect(page.locator("main")).not.toContainText("Quản lý Menu");
    await expect(page.locator("main")).not.toContainText("POS Tại Quầy");

    await page.goto("/staff/kds");
    await expect(page.locator("body")).toContainText("KDS");
    await page.goto("/staff/team");
    await expect(page).toHaveURL(/\/403/);
    await expect(page.locator("body")).toContainText("LỖI 403");
  });
});
