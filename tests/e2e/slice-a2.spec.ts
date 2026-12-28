import { expect, test } from "@playwright/test";

test.describe("Elixir Slice A2 — Full Customer -> POS Multi-tab -> KDS -> Shifts E2E", () => {
  test("executes open shift, guest 2-unit order, POS multi-tab, KDS progression, and shift close", async ({
    browser,
  }) => {
    const staffCtx = await browser.newContext();
    const customerCtx = await browser.newContext();
    const staffPage = await staffCtx.newPage();
    const customerPage = await customerCtx.newPage();

    try {
      // 1. Manager logs in and ensures an open shift exists (500,000đ)
      await staffPage.goto("/staff/login");
      await staffPage.getByLabel("Tên đăng nhập").fill("manager");
      await staffPage.getByLabel("Mật khẩu").fill("ElixirDemo#2026");
      await staffPage.getByRole("button", { name: /Đăng nhập nội bộ/i }).click();
      await expect(staffPage).toHaveURL(/\/staff$/);

      await staffPage.goto("/staff/shifts");
      await expect(
        staffPage.getByRole("heading", { name: /Quản Lý Ca/i }),
      ).toBeVisible();
      const openBtn = staffPage.getByRole("button", { name: "Mở ca ngay" });
      if (await openBtn.isVisible().catch(() => false)) {
        await staffPage.getByLabel(/Tiền mặt đầu ca/i).fill("500000");
        await openBtn.click();
      }
      await expect(
        staffPage.getByRole("link", { name: /Đối chiếu & Đóng ca/i }),
      ).toBeVisible();

      // 2. Customer adds 2 cups of Trà xoài and checks out
      await customerPage.goto("/menu");
      await expect(
        customerPage.locator("[data-testid='product-card-DRINK-MANGO']"),
      ).toBeVisible();
      await customerPage
        .locator("[data-testid='product-card-DRINK-MANGO']")
        .getByRole("button", { name: /Chọn món/i })
        .click();
      await customerPage.getByRole("button", { name: /Size L/i }).click();
      await customerPage.getByRole("button", { name: /Thêm vào giỏ/i }).click();

      // Increase quantity to 2 in QuickCartBar or CartPage
      await customerPage.getByRole("link", { name: /Đặt món/i }).click();
      await expect(customerPage).toHaveURL(/\/cart$/);
      await customerPage
        .getByRole("button", { name: "Tăng Trà xoài" })
        .click();
      await customerPage
        .getByRole("button", { name: /Tiếp tục đặt món/i })
        .click();
      await expect(customerPage).toHaveURL(/\/checkout$/);

      await customerPage.getByLabel("Tên người nhận").fill("Khách E2E");
      await expect(
        customerPage.getByRole("button", { name: /Xác nhận đặt đơn/i }),
      ).toBeEnabled();
      await customerPage
        .getByRole("button", { name: /Xác nhận đặt đơn/i })
        .click();

      await expect(customerPage).toHaveURL(/\/orders\/[0-9a-f-]+\/payment$/);
      await customerPage
        .getByRole("link", { name: /Theo dõi tiến độ pha chế/i })
        .click();
      await expect(customerPage).toHaveURL(/\/orders\/[0-9a-f-]+$/);

      const publicCode = (
        await customerPage.getByRole("heading", { level: 1 }).innerText()
      ).trim();
      expect(publicCode).toMatch(/^ELX-/);
      await expect(customerPage.getByTestId("unit-card-1")).toBeVisible();
      await expect(customerPage.getByTestId("unit-card-2")).toBeVisible();

      // 3. Staff accepts customer's order in S04 -> S05
      await staffPage.goto("/staff/orders");
      await staffPage.getByRole("link", { name: new RegExp(publicCode) }).click();
      await expect(staffPage).toHaveURL(/\/staff\/orders\/[0-9a-f-]+$/);
      await staffPage.getByRole("button", { name: "Tiếp nhận đơn" }).click();
      await expect(staffPage.getByText("ACCEPTED")).toBeVisible();

      // 4. Staff tests Multi-Tab POS (S03)
      await staffPage.goto("/staff/pos");
      await expect(staffPage.getByTestId("pos-tab-1")).toBeVisible();
      // Add an item to Đơn #1 and submit (leave awaiting payment)
      await staffPage
        .getByRole("button", { name: /Size M|M ·/i })
        .first()
        .click();
      await staffPage
        .getByRole("button", { name: /Gửi & Tiếp nhận đơn/i })
        .click();
      await expect(staffPage.getByTestId("pos-tab-1")).toContainText("Chờ TT");

      // Open Đơn #2 while Đơn #1 waits for payment
      await staffPage.getByRole("button", { name: "+ Đơn mới" }).click();
      await expect(staffPage.getByTestId("pos-tab-2")).toBeVisible();
      await staffPage
        .getByRole("button", { name: /Size L|L ·/i })
        .first()
        .click();
      await staffPage
        .getByRole("button", { name: /Gửi & Tiếp nhận đơn/i })
        .click();
      await expect(staffPage.getByTestId("pos-tab-2")).toContainText("Chờ TT");

      // Collect cash on Đơn #2 first
      await staffPage
        .getByRole("button", { name: "Xác nhận thu tiền mặt" })
        .click();
      await expect(
        staffPage.getByText("Đã thu tiền mặt hoàn tất"),
      ).toBeVisible();
      await expect(staffPage.getByTestId("pos-tab-2")).toContainText("Đã thu");

      // Switch back to Đơn #1 and verify it's still awaiting payment, then pay
      await staffPage.getByTestId("pos-tab-1").click();
      await expect(
        staffPage.getByRole("button", { name: "Xác nhận thu tiền mặt" }),
      ).toBeVisible();
      await staffPage
        .getByRole("button", { name: "Xác nhận thu tiền mặt" })
        .click();
      await expect(
        staffPage.getByText("Đã thu tiền mặt hoàn tất"),
      ).toBeVisible();

      // 5. KDS transitions customer's 2 units: Bắt đầu pha -> Sẵn sàng -> Đã giao
      await staffPage.goto("/staff/kds");
      for (const ordinal of [1, 2]) {
        const card = staffPage.getByTestId(`kds-card-${publicCode}-${ordinal}`);
        await expect(card).toBeVisible();
        await card.getByRole("button", { name: "Bắt đầu pha" }).click();
        await card.getByRole("button", { name: "Sẵn sàng" }).click();
        await card.getByRole("button", { name: "Đã giao" }).click();
        await expect(card).toBeHidden();
      }

      // 6. Customer sees both units DELIVERED ("Đã giao")
      await customerPage.reload();
      await expect(customerPage.getByTestId("unit-card-1")).toContainText(
        "Đã giao",
      );
      await expect(customerPage.getByTestId("unit-card-2")).toContainText(
        "Đã giao",
      );

      // 7. Manager closes shift with exact expected cash
      await staffPage.goto("/staff/shifts");
      await staffPage
        .getByRole("link", { name: /Đối chiếu & Đóng ca/i })
        .click();
      await expect(staffPage).toHaveURL(/\/staff\/shifts\/[0-9a-f-]+\/close$/);
      const actualInput = staffPage.getByLabel(/Tiền mặt thực đếm/i);
      const expectedCash = await actualInput.getAttribute("placeholder");
      expect(expectedCash).toBeTruthy();
      await actualInput.fill(expectedCash!);
      await staffPage.getByRole("button", { name: "Xác nhận đóng ca" }).click();
      await expect(staffPage).toHaveURL(/\/staff\/shifts$/);
      await expect(
        staffPage.getByRole("button", { name: "Mở ca ngay" }),
      ).toBeVisible();
    } finally {
      await staffCtx.close();
      await customerCtx.close();
    }
  });
});
