import { animate, motion, useReducedMotion } from "motion/react";
import { type PointerEvent, useEffect, useRef, useState } from "react";

export interface MemberPassCardProps {
  displayName: string;
  username?: string | null;
  points?: number;
  memberSince?: string | null;
  previewMode?: boolean;
  readyHighlight?: boolean;
  className?: string;
}

const ARRIVAL_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export function getMemberTier(points: number): {
  label: string;
  nextLabel: string | null;
  nextTarget: number | null;
  progressPct: number;
  remaining: number;
} {
  if (points >= 200) {
    return {
      label: "Hội viên Vàng",
      nextLabel: null,
      nextTarget: null,
      progressPct: 100,
      remaining: 0,
    };
  }
  if (points >= 50) {
    const pct = Math.min(100, Math.round(((points - 50) / 150) * 100));
    return {
      label: "Người sành vị",
      nextLabel: "Hội viên Vàng",
      nextTarget: 200,
      progressPct: pct,
      remaining: 200 - points,
    };
  }
  const pct = Math.min(100, Math.round((points / 50) * 100));
  return {
    label: "Khách mới",
    nextLabel: "Người sành vị",
    nextTarget: 50,
    progressPct: pct,
    remaining: 50 - points,
  };
}

export function MemberPassCard({
  displayName,
  username,
  points = 0,
  memberSince,
  previewMode = false,
  readyHighlight = false,
  className = "",
}: MemberPassCardProps) {
  const prefersReducedMotion = useReducedMotion() ?? false;
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 35, active: false });
  const [displayPoints, setDisplayPoints] = useState(points);
  const prevPointsRef = useRef(points);

  useEffect(() => {
    if (prefersReducedMotion) {
      setDisplayPoints(points);
      prevPointsRef.current = points;
      return;
    }
    const from = prevPointsRef.current;
    prevPointsRef.current = points;
    const controls = animate(from, points, {
      duration: 0.45,
      ease: ARRIVAL_EASE,
      onUpdate: (latest) => setDisplayPoints(Math.round(latest)),
    });
    return () => controls.stop();
  }, [points, prefersReducedMotion]);

  const tier = getMemberTier(points);
  const resolvedName =
    displayName.trim() || (previewMode ? "Tên của bạn" : "Thành viên Elixir");
  const resolvedHandle = username?.trim()
    ? `@${username.trim().replace(/^@/, "")}`
    : previewMode
      ? "@thanhvien"
      : "";
  const formattedYear = memberSince
    ? new Date(memberSince).getFullYear().toString()
    : new Date().getFullYear().toString();

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (prefersReducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - py) * 7,
      ry: (px - 0.5) * 8,
      gx: px * 100,
      gy: py * 100,
      active: true,
    });
  };

  const onPointerLeave = () => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 35, active: false });
  };

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 14, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.52, ease: ARRIVAL_EASE }}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      style={{ perspective: "900px" }}
      className={`select-none ${className}`}
    >
      <div
        style={{
          transform: prefersReducedMotion
            ? undefined
            : `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
          transition: tilt.active
            ? "transform 110ms ease-out, border-color 300ms ease, box-shadow 300ms ease"
            : "transform 480ms cubic-bezier(0.22, 1, 0.36, 1), border-color 300ms ease, box-shadow 300ms ease",
        }}
        className={`relative overflow-hidden border bg-[#1B1D1A] p-6 text-[#F5F1E8] sm:p-7 ${
          readyHighlight
            ? "border-[#EBC484]/70 shadow-[0_24px_48px_-14px_rgba(235,196,132,0.24)]"
            : "border-[#F5F1E8]/20 shadow-[0_24px_48px_-16px_rgba(20,18,14,0.45)]"
        }`}
      >
        {/* Single authored foil sheen sweep on mount */}
        {!prefersReducedMotion && (
          <motion.div
            aria-hidden="true"
            initial={{ x: "-120%", opacity: 0 }}
            animate={{ x: "160%", opacity: [0, 0.65, 0] }}
            transition={{ duration: 0.95, delay: 0.25, ease: ARRIVAL_EASE }}
            className="pointer-events-none absolute inset-y-0 left-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-[#F2D399]/22 to-transparent"
          />
        )}

        {/* Warm foil sheen tracking cursor */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-300"
          style={{
            opacity: tilt.active ? 0.95 : 0.45,
            background: `radial-gradient(280px circle at ${tilt.gx}% ${tilt.gy}%, rgba(235, 196, 132, 0.24), rgba(227, 118, 92, 0.08) 42%, transparent 72%)`,
          }}
        />

        {/* Delicate corner registration accents */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-3 border border-[#F5F1E8]/10"
        />

        <div className="relative z-10 flex flex-col justify-between gap-8">
          {/* Card top row */}
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[#F5F1E8]/30 bg-[#F5F1E8]/10 font-display text-base font-bold text-[#F5F1E8]">
                e
              </span>
              <div>
                <p className="font-display text-sm font-bold tracking-tight text-[#F5F1E8]">
                  Elixir<span className="text-[var(--coral)]">.</span>
                </p>
                <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#E6DFD2]/75">
                  Flavor Club · {formattedYear}
                </p>
              </div>
            </div>

            <span
              className={`shrink-0 whitespace-nowrap border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] transition-colors duration-300 ${
                readyHighlight
                  ? "border-[#EBC484] bg-[#EBC484]/25 text-[#FFF0D1]"
                  : "border-[#EBC484]/45 bg-[#EBC484]/12 text-[#F2D399]"
              }`}
            >
              {readyHighlight && previewMode ? "Sẵn sàng phát hành" : tier.label}
            </span>
          </div>

          {/* Holder identity & live points */}
          <div className="flex items-end justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-[0.16em] text-[#E6DFD2]/65">
                {previewMode ? "Xem trước thẻ thành viên" : "Chủ thẻ"}
              </p>
              <p className="mt-1 truncate font-display text-xl font-bold tracking-tight text-[#F5F1E8] transition-colors duration-200 sm:text-2xl">
                {resolvedName}
              </p>
              {resolvedHandle && (
                <p className="mt-0.5 truncate font-mono text-xs text-[#E6DFD2]/75">
                  {resolvedHandle}
                </p>
              )}
            </div>

            <div className="shrink-0 text-right">
              <p className="text-[10px] uppercase tracking-[0.16em] text-[#E6DFD2]/65">
                Số dư
              </p>
              <p className="mt-0.5 font-display text-2xl font-extrabold tabular-nums text-[#F2D399] sm:text-3xl">
                {displayPoints}
              </p>
              <p className="text-[10px] uppercase tracking-[0.14em] text-[#E6DFD2]/70">
                điểm
              </p>
            </div>
          </div>

          {/* Tier progress bar using GPU-friendly scaleX */}
          <div className="space-y-1.5 border-t border-[#F5F1E8]/12 pt-3.5">
            <div className="flex items-center justify-between text-[11px] text-[#E6DFD2]/80">
              <span>
                {tier.nextLabel
                  ? `Còn ${tier.remaining} điểm để lên ${tier.nextLabel}`
                  : "Bạn đang ở hạng cao nhất tại Elixir"}
              </span>
              <span className="font-mono text-[10px] tabular-nums text-[#F2D399]">
                {tier.progressPct}%
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden bg-[#F5F1E8]/12">
              <motion.div
                initial={prefersReducedMotion ? false : { scaleX: 0 }}
                animate={{ scaleX: tier.progressPct / 100 }}
                transition={{ duration: 0.65, ease: ARRIVAL_EASE }}
                style={{ transformOrigin: "left" }}
                className="h-full w-full bg-[#EBC484]"
              />
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
