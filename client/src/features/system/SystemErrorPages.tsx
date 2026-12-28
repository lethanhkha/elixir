import { Component, type ErrorInfo, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ElixirHeader } from "../../components/ElixirHeader";

export function ForbiddenPage() {
  return (
    <div className="min-h-screen bg-[var(--cream)] text-[var(--ink)]">
      <ElixirHeader />
      <main className="mx-auto max-w-xl px-4 py-20 text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--coral)]">
          X01 · 403
        </p>
        <h1 className="mt-2 font-display text-3xl font-extrabold">
          Không có quyền truy cập<span className="text-[var(--coral)]">.</span>
        </h1>
        <p className="mt-3 text-sm text-[var(--slate-muted)]">
          Tài khoản hiện tại không có đủ quyền hạn để xem hoặc thao tác trên trang
          này. Nếu bạn nghĩ đây là nhầm lẫn, vui lòng liên hệ Chủ quán.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            to="/staff"
            className="bg-[var(--ink)] px-5 py-2.5 text-sm font-semibold text-[var(--cream)]"
          >
            Về bảng điều khiển
          </Link>
          <Link
            to="/"
            className="border border-[var(--hairline-strong)] px-5 py-2.5 text-sm font-semibold text-[var(--ink)]"
          >
            Trang chủ Elixir
          </Link>
        </div>
      </main>
    </div>
  );
}

export function NotFoundPage() {
  return (
    <div className="min-h-screen bg-[var(--cream)] text-[var(--ink)]">
      <ElixirHeader />
      <main className="mx-auto max-w-xl px-4 py-20 text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--coral)]">
          X02 · 404
        </p>
        <h1 className="mt-2 font-display text-3xl font-extrabold">
          Không tìm thấy trang<span className="text-[var(--coral)]">.</span>
        </h1>
        <p className="mt-3 text-sm text-[var(--slate-muted)]">
          Liên kết bạn mở không tồn tại, đã được di chuyển hoặc bạn không có quyền
          truy cập đối tượng này.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            to="/menu"
            className="bg-[var(--ink)] px-5 py-2.5 text-sm font-semibold text-[var(--cream)]"
          >
            Xem menu đồ uống
          </Link>
          <Link
            to="/"
            className="border border-[var(--hairline-strong)] px-5 py-2.5 text-sm font-semibold text-[var(--ink)]"
          >
            Về trang chủ
          </Link>
        </div>
      </main>
    </div>
  );
}

export function ServiceUnavailablePage({
  onRetry,
}: {
  onRetry?: () => void;
}) {
  return (
    <div className="min-h-screen bg-[var(--cream)] text-[var(--ink)]">
      <ElixirHeader />
      <main className="mx-auto max-w-xl px-4 py-20 text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--coral)]">
          X03 · 503
        </p>
        <h1 className="mt-2 font-display text-3xl font-extrabold">
          Dịch vụ tạm gián đoạn<span className="text-[var(--coral)]">.</span>
        </h1>
        <p className="mt-3 text-sm text-[var(--slate-muted)]">
          Không thể tải dữ liệu ngay lúc này. Giỏ hàng trên thiết bị của bạn vẫn
          được giữ nguyên; vui lòng thử lại sau ít giây.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => (onRetry ? onRetry() : window.location.reload())}
            className="bg-[var(--ink)] px-5 py-2.5 text-sm font-semibold text-[var(--cream)]"
          >
            Thử lại
          </button>
          <Link
            to="/"
            className="border border-[var(--hairline-strong)] px-5 py-2.5 text-sm font-semibold text-[var(--ink)]"
          >
            Về trang chủ
          </Link>
        </div>
      </main>
    </div>
  );
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class AppErrorBoundary extends Component<
  { children: ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Elixir UI error:", error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <ServiceUnavailablePage
          onRetry={() => {
            this.setState({ hasError: false });
            window.location.href = "/";
          }}
        />
      );
    }
    return this.props.children;
  }
}
