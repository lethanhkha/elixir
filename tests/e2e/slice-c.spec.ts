import { expect, test } from "@playwright/test";

test.describe("Elixir Release C — 3D Hero, Member Portal, QR Table & Promotions", () => {
  test("registers member, scans QR table, applies ELIXIR10K promo, manages table sessions, and creates promo", async ({
    browser,
  }) => {
    const customerCtx = await browser.newContext();
    const staffCtx = await browser.newContext();
    const customerPage = await customerCtx.newPage();
    const staffPage = await staffCtx.newPage();

    try {
      // 1. Member registration on /member
      const uniq = Date.now().toString(36);
      await customerPage.goto("/member");
      await customerPage.getByLabel("Tên hiển thị").fill("Khách Release C");
      await customerPage.getByLabel("Tên đăng nhập").fill(`mem_${uniq}`);
      await customerPage
        .getByLabel(/Mật khẩu/i)
        .fill("StrongMemberPass#2026");
      await customerPage
        .getByRole("button", { name: "Tạo tài khoản thành viên" })
        .click();

      await expect(
        customerPage.getByTestId("member-recovery-code"),
      ).toBeVisible();
      await expect(customerPage.getByTestId("member-points")).toContainText(
        "0 điểm",
      );

      // 2. Scan QR table link -> /menu?table=B01
      await customerPage.goto("/table/elixir-table-b01");
      await expect(customerPage).toHaveURL(/\/menu\?table=B01$/);

      // 3. Add Trà xoài L (45,000đ) -> Checkout with ELIXIR10K (-10,000đ)
      await customerPage
        .locator("[data-testid='product-card-DRINK-MANGO']")
        .getByRole("button", { name: /Chọn món/i })
        .click();
      await customerPage.getByRole("button", { name: /Size L/i }).click();
      await customerPage.getByRole("button", { name: /Thêm vào giỏ/i }).click();
      await customerPage.getByRole("link", { name: /Đặt món/i }).click();
      await customerPage
        .getByRole("button", { name: /Tiếp tục đặt món/i })
        .click();
      await expect(customerPage).toHaveURL(/\/checkout$/);

      await customerPage.getByLabel(/Mã khuyến mãi/i).fill("ELIXIR10K");
      await customerPage.getByRole("button", { name: "Áp dụng" }).click();
      await expect(customerPage.getByText("-10.000đ")).toBeVisible();
      await customerPage
        .getByRole("button", { name: /Xác nhận đặt đơn/i })
        .click();
      await expect(customerPage).toHaveURL(/\/orders\/[0-9a-f-]+\/payment$/);

      // 4. Staff manages table sessions (S12)
      await staffPage.goto("/staff/login");
      await staffPage.getByLabel("Tên đăng nhập").fill("manager");
      await staffPage.getByLabel("Mật khẩu").fill("ElixirDemo#2026");
      await staffPage.getByRole("button", { name: /Đăng nhập nội bộ/i }).click();
      await expect(staffPage).toHaveURL(/\/staff$/);

      await staffPage.goto("/staff/tables");
      const b01 = staffPage.getByTestId("table-card-B01");
      await expect(b01).toBeVisible();
      await b01.getByRole("button", { name: "Mở phiên" }).click();
      await expect(b01).toContainText("Đang mở");
      await b01.getByRole("button", { name: "Chuyển bàn" }).click();
      await expect(b01).toContainText("Trống");
      await staffPage
        .getByRole("button", { name: "Đóng phiên" })
        .first()
        .click();
      await expect(staffPage.getByText("Đang mở")).toHaveCount(0);

      // 5. Manager creates a promo (S30)
      await staffPage.goto("/staff/promotions");
      const pCode = `E2E${uniq.toUpperCase()}`;
      await staffPage.getByPlaceholder(/Mã \(vd:/i).fill(pCode);
      await staffPage.getByPlaceholder("Tên chương trình").fill("Khuyến mãi E2E");
      await staffPage
        .getByRole("button", { name: "Tạo mã khuyến mãi" })
        .click();
      await expect(staffPage.getByText(pCode)).toBeVisible();
    } finally {
      await customerCtx.close();
      await staffCtx.close();
    }
  });
});
