import { Suspense, lazy } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { CartPage } from "../features/cart/CartPage";
import { CheckoutPage } from "../features/checkout/CheckoutPage";
import { HomePage } from "../features/home/HomePage";
import { MenuPage } from "../features/menu/MenuPage";
import { OrderTrackingPage } from "../features/orders/OrderTrackingPage";
import { PaymentStatusPage } from "../features/orders/PaymentStatusPage";

// Code-split internal staff bundle away from customer routes per 02-system-architecture.md
const StaffLoginPage = lazy(() =>
  import("../features/staff-auth/StaffLoginPage").then((m) => ({
    default: m.StaffLoginPage,
  })),
);
const StaffHomePlaceholder = lazy(() =>
  import("../features/staff-auth/StaffHomePlaceholder").then((m) => ({
    default: m.StaffHomePlaceholder,
  })),
);

function StaffLoadingFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--cream)] text-sm text-[var(--slate-muted)]">
      Đang tải khu vực nội bộ...
    </div>
  );
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/menu" element={<MenuPage />} />
        <Route path="/cart" element={<CartPage />} />
        <Route path="/checkout" element={<CheckoutPage />} />
        <Route path="/orders/:id/payment" element={<PaymentStatusPage />} />
        <Route path="/orders/:id" element={<OrderTrackingPage />} />
        <Route
          path="/staff/login"
          element={
            <Suspense fallback={<StaffLoadingFallback />}>
              <StaffLoginPage />
            </Suspense>
          }
        />
        <Route
          path="/staff"
          element={
            <Suspense fallback={<StaffLoadingFallback />}>
              <StaffHomePlaceholder />
            </Suspense>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
