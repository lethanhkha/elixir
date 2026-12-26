import type { TableWithSession } from "@elixir/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { staffFetch } from "../../../lib/staffApi";
import { StaffShell } from "../StaffShell";

export function TablesPage() {
  const queryClient = useQueryClient();
  const [moveTargets, setMoveTargets] = useState<Record<string, string>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const tablesQuery = useQuery({
    queryKey: ["staff-tables"],
    refetchInterval: 4000,
    queryFn: () => staffFetch<TableWithSession[]>("/api/v1/tables"),
  });

  const openMutation = useMutation({
    mutationFn: (tableId: string) =>
      staffFetch("/api/v1/table-sessions", {
        method: "POST",
        body: JSON.stringify({ tableId }),
      }),
    onSuccess: () => {
      setErrorMsg(null);
      void queryClient.invalidateQueries({ queryKey: ["staff-tables"] });
    },
    onError: (e) => setErrorMsg((e as Error).message),
  });

  const moveMutation = useMutation({
    mutationFn: (p: { sessionId: string; toTableId: string; version: number }) =>
      staffFetch(`/api/v1/table-sessions/${p.sessionId}/move`, {
        method: "POST",
        body: JSON.stringify({
          toTableId: p.toTableId,
          expectedVersion: p.version,
        }),
      }),
    onSuccess: () => {
      setErrorMsg(null);
      void queryClient.invalidateQueries({ queryKey: ["staff-tables"] });
    },
    onError: (e) => setErrorMsg((e as Error).message),
  });

  const closeMutation = useMutation({
    mutationFn: (p: { sessionId: string; version: number }) =>
      staffFetch(`/api/v1/table-sessions/${p.sessionId}/close`, {
        method: "POST",
        body: JSON.stringify({ expectedVersion: p.version }),
      }),
    onSuccess: () => {
      setErrorMsg(null);
      void queryClient.invalidateQueries({ queryKey: ["staff-tables"] });
    },
    onError: (e) => setErrorMsg((e as Error).message),
  });

  const tables = tablesQuery.data ?? [];
  const freeTables = tables.filter((t) => !t.openSession);

  return (
    <StaffShell title="S12 · Sơ Đồ 8 Bàn & Phiên Bàn">
      {() => (
        <div className="space-y-4">
          {errorMsg && (
            <div className="border border-[var(--coral)] bg-[var(--coral)]/10 p-3 text-xs text-[var(--coral)]">
              {errorMsg}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {tables.map((t) => {
              const occupied = Boolean(t.openSession);
              const targetId = moveTargets[t.id] ?? freeTables[0]?.id ?? "";
              return (
                <div
                  key={t.id}
                  data-testid={`table-card-${t.code}`}
                  className={`space-y-3 border p-4 ${
                    occupied
                      ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--cream)]"
                      : "border-[var(--hairline-strong)] bg-[var(--cream-raised)] text-[var(--ink)]"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-lg font-bold">{t.code}</span>
                    <span
                      className={`px-2 py-0.5 text-[10px] font-bold uppercase ${
                        occupied
                          ? "bg-[var(--lime)] text-[var(--ink)]"
                          : "bg-stone-200 text-stone-700"
                      }`}
                    >
                      {occupied ? "Đang mở" : "Trống"}
                    </span>
                  </div>
                  <p className="text-xs opacity-75">{t.label}</p>

                  {!occupied ? (
                    <button
                      type="button"
                      onClick={() => openMutation.mutate(t.id)}
                      className="w-full bg-[var(--ink)] px-3 py-2 text-xs font-bold uppercase text-[var(--lime)]"
                    >
                      Mở phiên
                    </button>
                  ) : (
                    <div className="space-y-2 text-xs">
                      {freeTables.length > 0 && (
                        <div className="flex gap-1.5">
                          <select
                            aria-label={`Chuyển ${t.code} sang`}
                            value={targetId}
                            onChange={(e) =>
                              setMoveTargets((prev) => ({
                                ...prev,
                                [t.id]: e.target.value,
                              }))
                            }
                            className="flex-1 bg-[var(--cream)] px-2 py-1 text-[var(--ink)]"
                          >
                            {freeTables.map((ft) => (
                              <option key={ft.id} value={ft.id}>
                                {ft.code}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() =>
                              moveMutation.mutate({
                                sessionId: t.openSession!.id,
                                toTableId: targetId,
                                version: t.openSession!.version,
                              })
                            }
                            className="border border-[var(--cream)]/40 px-2.5 py-1 font-bold"
                          >
                            Chuyển bàn
                          </button>
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          closeMutation.mutate({
                            sessionId: t.openSession!.id,
                            version: t.openSession!.version,
                          })
                        }
                        className="w-full bg-[var(--coral)] px-3 py-1.5 font-bold uppercase text-white"
                      >
                        Đóng phiên
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </StaffShell>
  );
}
