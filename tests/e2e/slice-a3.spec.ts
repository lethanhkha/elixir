import { expect, test } from "@playwright/test";

test.describe("Elixir Slice A3 — MOCK Payment, FEFO Inventory & Core Reports (D-01)", () => {
  test("executes D-01 flow from MOCK online payment to delivery, FEFO receipt, and manager reports", async ({
    browser,
  }) => {
    const customerCtx = await browser.newContext();
    const staffCtx = await browser.newContext();
    const customerPage = await customerCtx.newPage();
    const staffPage = await staffCtx.newPage();

    try {
      // 1. Customer orders 1x Trà xoài L + topping (50,000đ)
      await customerPage.goto("/menu");
      await customerPage
        .locator("[data-testid='product-card-DRINK-MANGO']")
        .getByRole("button", { name: /Chọn món/i })
        .click();
      await customerPage.getByRole("button", { name: /Size L/i }).click();
      await customerPage.getByRole("button", { name: /Thêm topping/i }).click();
      await customerPage.getByRole("button", { name: /Thêm vào giỏ/i }).click();

      await customerPage.getByRole("link", { name: /Đặt món/i }).click();
      await expect(customerPage).toHaveURL(/\/cart$/);
      await customerPage
        .getByRole("button", { name: /Tiếp tục đặt món/i })
        .click();
      await expect(customerPage).toHaveURL(/\/checkout$/);

      await customerPage.getByLabel("Tên người nhận").fill("Khách D-01");
      await customerPage
        .getByRole("button", { name: /Xác nhận đặt đơn/i })
        .click();
      await expect(customerPage).toHaveURL(/\/orders\/[0-9a-f-]+\/payment$/);

      // 2. Customer pays via Online Payment Gateway
      await customerPage
        .getByRole("button", { name: /Thanh toán trực tuyến \(VNPAY \/ QR\)/i })
        .click();
      await expect(customerPage).toHaveURL(/\/mock-gateway\/pay/);
      await expect(
        customerPage.getByText("XÁC NHẬN THANH TOÁN TRỰC TUYẾN"),
      ).toBeVisible();
      await customerPage
        .getByRole("button", { name: /Xác nhận thanh toán thành công/i })
        .click();

      await expect(customerPage).toHaveURL(/\/orders\/[0-9a-f-]+$/);
      await expect(customerPage.getByText("Đã thanh toán")).toBeVisible();
      const publicCode = (
        await customerPage.getByRole("heading", { level: 1 }).innerText()
      ).trim();

      // 3. Manager accepts order, starts, readies, delivers via KDS
      await staffPage.goto("/staff/login");
      await staffPage.getByLabel("Tên đăng nhập").fill("manager");
      await staffPage.getByLabel("Mật khẩu").fill("ElixirDemo#2026");
      await staffPage.getByRole("button", { name: /Đăng nhập nội bộ/i }).click();
      await expect(staffPage).toHaveURL(/\/staff$/);

      await staffPage.goto("/staff/orders");
      await staffPage.getByRole("link", { name: new RegExp(publicCode) }).click();
      await staffPage.getByRole("button", { name: "Tiếp nhận đơn" }).click();
      await expect(staffPage.getByText("ACCEPTED")).toBeVisible();

      await staffPage.goto("/staff/kds");
      const card = staffPage.getByTestId(`kds-card-${publicCode}-1`);
      await expect(card).toBeVisible();
      await card.getByRole("button", { name: "Bắt đầu pha" }).click();
      await card.getByRole("button", { name: "Sẵn sàng" }).click();
      await card.getByRole("button", { name: "Đã giao" }).click();
      await expect(card).toBeHidden();

      // 4. Customer sees unit DELIVERED
      await customerPage.reload();
      await expect(customerPage.getByTestId("unit-card-1")).toContainText(
        "Đã giao",
      );

      // 5. Manager verifies LOT-PUREE-01 & creates goods receipt
      await staffPage.goto("/staff/inventory");
      await expect(staffPage.getByText("LOT-PUREE-01")).toBeVisible();
      await staffPage
        .getByRole("button", { name: "Xác nhận nhập kho" })
        .click();
      await expect(staffPage.getByText(/Đã nhập kho thành công/i)).toBeVisible();

      // 6. Manager verifies core reports (S36-S37)
      await staffPage.goto("/staff/reports");
      await expect(staffPage.getByTestId("kpi-net-revenue")).toContainText("đ");
      await expect(staffPage.getByTestId("kpi-cogs")).toContainText("đ");
      await expect(staffPage.getByTestId("kpi-gross-profit")).toContainText("đ");
    } finally {
      await customerCtx.close();
      await staffCtx.close();
    }
  });
});
