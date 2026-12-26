import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

export function TableQrLandingPage() {
  const { qrPublicId } = useParams<{ qrPublicId: string }>();
  const navigate = useNavigate();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!qrPublicId) return;
    let active = true;
    fetch(`/api/v1/tables/public/${encodeURIComponent(qrPublicId)}`)
      .then(async (res) => {
        if (!res.ok) {
          throw new Error("Mã QR bàn không hợp lệ hoặc bàn tạm ngưng.");
        }
        const json = (await res.json()) as {
          data: { code: string; label: string };
        };
        if (!active) return;
        window.sessionStorage.setItem("elixir_table_code", json.data.code);
        navigate(`/menu?table=${encodeURIComponent(json.data.code)}`, {
          replace: true,
        });
      })
      .catch((e) => {
        if (active) setErrorMsg((e as Error).message);
      });
    return () => {
      active = false;
    };
  }, [qrPublicId, navigate]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--cream)] px-4 text-center text-[var(--ink)]">
      {errorMsg ? (
        <>
          <p className="font-display text-lg font-bold text-[var(--coral)]">
            {errorMsg}
          </p>
          <Link
            to="/menu"
            className="mt-4 bg-[var(--ink)] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-[var(--cream)]"
          >
            Xem thực đơn
          </Link>
        </>
      ) : (
        <p className="text-sm text-[var(--slate-muted)]">
          Đang định vị bàn ăn...
        </p>
      )}
    </div>
  );
}
