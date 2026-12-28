import { Suspense, lazy } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { CartPage } from "../features/cart/CartPage";
import { CheckoutPage } from "../features/checkout/CheckoutPage";
import { HomePage } from "../features/home/HomePage";
import { MenuPage } from "../features/menu/MenuPage";
import { OrderTrackingPage } from "../features/orders/OrderTrackingPage";
import { PaymentStatusPage } from "../features/orders/PaymentStatusPage";
import { MockGatewayPage } from "../features/orders/MockGatewayPage";
import { MemberPortalPage } from "../features/member/MemberPortalPage";
import { TableQrLandingPage } from "../features/tables/TableQrLandingPage";

// Code-split internal staff bundle away from customer routes per 02-system-architecture.md
const StaffLoginPage = lazy(() =>
  import("../features/staff-auth/StaffLoginPage").then((m) => ({
    default: m.StaffLoginPage,
  })),
);
const StaffHubPage = lazy(() =>
  import("../features/staff/StaffHubPage").then((m) => ({
    default: m.StaffHubPage,
  })),
);
const PosPage = lazy(() =>
  import("../features/staff/pos/PosPage").then((m) => ({
    default: m.PosPage,
  })),
);
const StaffOrdersPage = lazy(() =>
  import("../features/staff/orders/StaffOrdersPage").then((m) => ({
    default: m.StaffOrdersPage,
  })),
);
const StaffOrderDetailPage = lazy(() =>
  import("../features/staff/orders/StaffOrderDetailPage").then((m) => ({
    default: m.StaffOrderDetailPage,
  })),
);
const KdsQueuePage = lazy(() =>
  import("../features/staff/kds/KdsQueuePage").then((m) => ({
    default: m.KdsQueuePage,
  })),
);
const ShiftPage = lazy(() =>
  import("../features/staff/shifts/ShiftPage").then((m) => ({
    default: m.ShiftPage,
  })),
);
const ShiftClosePage = lazy(() =>
  import("../features/staff/shifts/ShiftClosePage").then((m) => ({
    default: m.ShiftClosePage,
  })),
);
const InventoryPage = lazy(() =>
  import("../features/staff/inventory/InventoryPage").then((m) => ({
    default: m.InventoryPage,
  })),
);
const CatalogPage = lazy(() =>
  import("../features/staff/catalog/CatalogPage").then((m) => ({
    default: m.CatalogPage,
  })),
);
const ProductEditorPage = lazy(() =>
  import("../features/staff/catalog/ProductEditorPage").then((m) => ({
    default: m.ProductEditorPage,
  })),
);
const RecipeEditorPage = lazy(() =>
  import("../features/staff/catalog/RecipeEditorPage").then((m) => ({
    default: m.RecipeEditorPage,
  })),
);
const InventoryItemsPage = lazy(() =>
  import("../features/staff/inventory/InventoryItemsPage").then((m) => ({
    default: m.InventoryItemsPage,
  })),
);
const InventoryItemDetailPage = lazy(() =>
  import("../features/staff/inventory/InventoryItemDetailPage").then((m) => ({
    default: m.InventoryItemDetailPage,
  })),
);
const SuppliersPage = lazy(() =>
  import("../features/staff/inventory/SuppliersPage").then((m) => ({
    default: m.SuppliersPage,
  })),
);
const ReportsPage = lazy(() =>
  import("../features/staff/reports/ReportsPage").then((m) => ({
    default: m.ReportsPage,
  })),
);
const UnitTracePage = lazy(() =>
  import("../features/staff/reports/UnitTracePage").then((m) => ({
    default: m.UnitTracePage,
  })),
);
const TablesPage = lazy(() =>
  import("../features/staff/tables/TablesPage").then((m) => ({
    default: m.TablesPage,
  })),
);
const PromotionsPage = lazy(() =>
  import("../features/staff/promotions/PromotionsPage").then((m) => ({
    default: m.PromotionsPage,
  })),
);
const PaymentsPage = lazy(() =>
  import("../features/staff/payments/PaymentsPage").then((m) => ({
    default: m.PaymentsPage,
  })),
);
const ApprovalsPage = lazy(() =>
  import("../features/staff/approvals/ApprovalsPage").then((m) => ({
    default: m.ApprovalsPage,
  })),
);
const GoodsReceiptsPage = lazy(() =>
  import("../features/staff/inventory/GoodsReceiptsPage").then((m) => ({
    default: m.GoodsReceiptsPage,
  })),
);
const GoodsReceiptDetailPage = lazy(() =>
  import("../features/staff/inventory/GoodsReceiptDetailPage").then((m) => ({
    default: m.GoodsReceiptDetailPage,
  })),
);
const ProductionPage = lazy(() =>
  import("../features/staff/inventory/ProductionPage").then((m) => ({
    default: m.ProductionPage,
  })),
);
const ProductionDetailPage = lazy(() =>
  import("../features/staff/inventory/ProductionDetailPage").then((m) => ({
    default: m.ProductionDetailPage,
  })),
);
const WastePage = lazy(() =>
  import("../features/staff/inventory/WastePage").then((m) => ({
    default: m.WastePage,
  })),
);
const WasteDetailPage = lazy(() =>
  import("../features/staff/inventory/WasteDetailPage").then((m) => ({
    default: m.WasteDetailPage,
  })),
);
const StockCountsPage = lazy(() =>
  import("../features/staff/inventory/StockCountsPage").then((m) => ({
    default: m.StockCountsPage,
  })),
);
const StockCountDetailPage = lazy(() =>
  import("../features/staff/inventory/StockCountDetailPage").then((m) => ({
    default: m.StockCountDetailPage,
  })),
);
const InventoryLedgerPage = lazy(() =>
  import("../features/staff/inventory/InventoryLedgerPage").then((m) => ({
    default: m.InventoryLedgerPage,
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
        <Route path="/mock-gateway/pay" element={<MockGatewayPage />} />
        <Route path="/member" element={<MemberPortalPage />} />
        <Route path="/table/:qrPublicId" element={<TableQrLandingPage />} />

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
              <StaffHubPage />
            </Suspense>
          }
        />
        <Route
          path="/staff/pos"
          element={
            <Suspense fallback={<StaffLoadingFallback />}>
              <PosPage />
            </Suspense>
          }
        />
        <Route
          path="/staff/orders"
          element={
            <Suspense fallback={<StaffLoadingFallback />}>
              <StaffOrdersPage />
            </Suspense>
          }
        />
        <Route
          path="/staff/orders/:id"
          element={
            <Suspense fallback={<StaffLoadingFallback />}>
              <StaffOrderDetailPage />
            </Suspense>
          }
        />
        <Route
          path="/staff/kds"
          element={
            <Suspense fallback={<StaffLoadingFallback />}>
              <KdsQueuePage />
            </Suspense>
          }
        />
        <Route
          path="/staff/shifts"
          element={
            <Suspense fallback={<StaffLoadingFallback />}>
              <ShiftPage />
            </Suspense>
          }
        />
        <Route
          path="/staff/shifts/:id/close"
          element={
            <Suspense fallback={<StaffLoadingFallback />}>
              <ShiftClosePage />
            </Suspense>
          }
        />
        <Route
          path="/staff/payments"
          element={
            <Suspense fallback={<StaffLoadingFallback />}>
              <PaymentsPage />
            </Suspense>
          }
        />
        <Route
          path="/staff/approvals"
          element={
            <Suspense fallback={<StaffLoadingFallback />}>
              <ApprovalsPage />
            </Suspense>
          }
        />
        <Route
          path="/staff/inventory"
          element={
            <Suspense fallback={<StaffLoadingFallback />}>
              <InventoryPage />
            </Suspense>
          }
        />
        <Route
          path="/staff/inventory/receipts"
          element={
            <Suspense fallback={<StaffLoadingFallback />}>
              <GoodsReceiptsPage />
            </Suspense>
          }
        />
        <Route
          path="/staff/inventory/receipts/:id"
          element={
            <Suspense fallback={<StaffLoadingFallback />}>
              <GoodsReceiptDetailPage />
            </Suspense>
          }
        />
        <Route
          path="/staff/inventory/production"
          element={
            <Suspense fallback={<StaffLoadingFallback />}>
              <ProductionPage />
            </Suspense>
          }
        />
        <Route
          path="/staff/inventory/production/:id"
          element={
            <Suspense fallback={<StaffLoadingFallback />}>
              <ProductionDetailPage />
            </Suspense>
          }
        />
        <Route
          path="/staff/inventory/waste"
          element={
            <Suspense fallback={<StaffLoadingFallback />}>
              <WastePage />
            </Suspense>
          }
        />
        <Route
          path="/staff/inventory/waste/:id"
          element={
            <Suspense fallback={<StaffLoadingFallback />}>
              <WasteDetailPage />
            </Suspense>
          }
        />
        <Route
          path="/staff/inventory/counts"
          element={
            <Suspense fallback={<StaffLoadingFallback />}>
              <StockCountsPage />
            </Suspense>
          }
        />
        <Route
          path="/staff/inventory/counts/:id"
          element={
            <Suspense fallback={<StaffLoadingFallback />}>
              <StockCountDetailPage />
            </Suspense>
          }
        />
        <Route
          path="/staff/inventory/ledger"
          element={
            <Suspense fallback={<StaffLoadingFallback />}>
              <InventoryLedgerPage />
            </Suspense>
          }
        />
        <Route
          path="/staff/catalog"
          element={
            <Suspense fallback={<StaffLoadingFallback />}>
              <CatalogPage />
            </Suspense>
          }
        />
        <Route
          path="/staff/catalog/new"
          element={
            <Suspense fallback={<StaffLoadingFallback />}>
              <ProductEditorPage />
            </Suspense>
          }
        />
        <Route
          path="/staff/catalog/:id"
          element={
            <Suspense fallback={<StaffLoadingFallback />}>
              <ProductEditorPage />
            </Suspense>
          }
        />
        <Route
          path="/staff/recipes/:id"
          element={
            <Suspense fallback={<StaffLoadingFallback />}>
              <RecipeEditorPage />
            </Suspense>
          }
        />
        <Route
          path="/staff/inventory/items"
          element={
            <Suspense fallback={<StaffLoadingFallback />}>
              <InventoryItemsPage />
            </Suspense>
          }
        />
        <Route
          path="/staff/inventory/items/:id"
          element={
            <Suspense fallback={<StaffLoadingFallback />}>
              <InventoryItemDetailPage />
            </Suspense>
          }
        />
        <Route
          path="/staff/suppliers"
          element={
            <Suspense fallback={<StaffLoadingFallback />}>
              <SuppliersPage />
            </Suspense>
          }
        />
        <Route
          path="/staff/reports"
          element={
            <Suspense fallback={<StaffLoadingFallback />}>
              <ReportsPage />
            </Suspense>
          }
        />
        <Route
          path="/staff/trace/:unitId"
          element={
            <Suspense fallback={<StaffLoadingFallback />}>
              <UnitTracePage />
            </Suspense>
          }
        />
        <Route
          path="/staff/tables"
          element={
            <Suspense fallback={<StaffLoadingFallback />}>
              <TablesPage />
            </Suspense>
          }
        />
        <Route
          path="/staff/promotions"
          element={
            <Suspense fallback={<StaffLoadingFallback />}>
              <PromotionsPage />
            </Suspense>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
