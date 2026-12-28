import type { PromotionDto } from "@elixir/contracts";
import { formatVnd } from "@elixir/domain";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { staffFetch } from "../../../lib/staffApi";
import { StaffShell } from "../StaffShell";

export function PromotionsPage() {
  const queryClient = useQueryClient();
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [type, setType] = useState<"FIXED" | "PERCENT">("FIXED");
  const [value, setValue] = useState("15000");
  const [minOrderVnd, setMinOrderVnd] = useState("50000");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const promosQuery = useQuery({
    queryKey: ["staff-promotions"],
    queryFn: () => staffFetch<PromotionDto[]>("/api/v1/promotions"),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      staffFetch<PromotionDto>("/api/v1/promotions", {
        method: "POST",
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          name: name.trim(),
          type,
          value: value.trim(),
          minOrderVnd: minOrderVnd.trim(),
        }),
      }),
    onSuccess: () => {
      setErrorMsg(null);
      setCode("");
      setName("");
      void queryClient.invalidateQueries({ queryKey: ["staff-promotions"] });
    },
    onError: (e) => setErrorMsg((e as Error).message),
  });

  return (
    <StaffShell title="Quản Lý Khuyến Mãi" allowedRoles={["CASHIER", "MANAGER", "OWNER"]}>
      {({ me }) => {
        const isManager = me.user.roles.some(
          (r) => r === "MANAGER" || r === "OWNER",
        );

        return (
          <div className="grid gap-6 lg:grid-cols-3">
            {isManager && (
              <section className="space-y-3 border border-[var(--hairline-strong)] bg-[var(--cream-raised)] p-5">
                <h2 className="text-xs font-bold uppercase tracking-wider">
                  Tạo mã khuyến mãi mới
                </h2>
                {errorMsg && (
                  <p className="border border-[var(--coral)] bg-[var(--coral)]/10 p-2 text-xs text-[var(--coral)]">
                    {errorMsg}
                  </p>
                )}
                <input
                  type="text"
                  placeholder="Mã (vd: SUMMER15K)"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="w-full border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2 font-mono text-sm uppercase"
                />
                <input
                  type="text"
                  placeholder="Tên chương trình"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2 text-xs"
                />
                <select
                  value={type}
                  onChange={(e) =>
                    setType(e.target.value as "FIXED" | "PERCENT")
                  }
                  className="w-full border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2 text-xs"
                >
                  <option value="FIXED">Giảm cố định (VND)</option>
                  <option value="PERCENT">Giảm theo phần trăm (%)</option>
                </select>
                <input
                  type="number"
                  placeholder="Giá trị giảm"
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  className="w-full border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2 font-mono text-sm"
                />
                <input
                  type="number"
                  placeholder="Đơn tối thiểu (VND)"
                  value={minOrderVnd}
                  onChange={(e) => setMinOrderVnd(e.target.value)}
                  className="w-full border border-[var(--hairline-strong)] bg-[var(--cream)] px-3 py-2 font-mono text-sm"
                />
                <button
                  type="button"
                  disabled={!code.trim() || !name.trim() || createMutation.isPending}
                  onClick={() => createMutation.mutate()}
                  className="w-full bg-[var(--ink)] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-[var(--lime)] disabled:opacity-40"
                >
                  Tạo mã khuyến mãi
                </button>
              </section>
            )}

            <section className="space-y-3 border border-[var(--hairline-strong)] bg-[var(--cream-raised)] p-5 lg:col-span-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--slate-muted)]">
                Danh sách mã khuyến mãi
              </h2>
              <div className="divide-y divide-[var(--hairline)] text-xs">
                {(promosQuery.data ?? []).map((p) => (
                  <div key={p.id} className="flex items-center justify-between py-3">
                    <div>
                      <p className="font-mono text-sm font-bold">{p.code}</p>
                      <p className="text-[var(--slate-muted)]">{p.name}</p>
                    </div>
                    <div className="text-right font-mono">
                      <p className="font-bold">
                        {p.type === "FIXED"
                          ? formatVnd(BigInt(p.value))
                          : `${p.value}%`}
                      </p>
                      <p className="text-[var(--slate-muted)]">
                        Đã dùng: {p.usedCount}
                        {p.usageLimit ? `/${p.usageLimit}` : ""}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        );
      }}
    </StaffShell>
  );
}
