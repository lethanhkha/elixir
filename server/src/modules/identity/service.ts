import type { StaffRole, StaffUserDto } from "@elixir/contracts";
import { and, eq, gt, isNull } from "drizzle-orm";
import { authSessions, userRoles, users } from "../../../db/schema/index.js";
import { recordAudit } from "../../platform/audit.js";
import type { ElixirDb } from "../../platform/db.js";
import {
  generateRandomToken,
  hashSessionToken,
  verifyPassword,
} from "../../platform/security.js";

const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

export interface AuthenticatedStaffSession {
  sessionId: string;
  csrfToken: string;
  user: StaffUserDto;
}

export async function loginStaff(
  db: ElixirDb,
  input: { login: string; password: string; requestId?: string },
): Promise<{ rawToken: string; session: AuthenticatedStaffSession } | null> {
  const loginNorm = input.login.trim().toLowerCase();
  const [userRow] = await db
    .select()
    .from(users)
    .where(and(eq(users.loginNormalized, loginNorm), eq(users.kind, "STAFF")))
    .limit(1);

  if (!userRow || !userRow.active) {
    return null;
  }

  const valid = await verifyPassword(userRow.passwordHash, input.password);
  if (!valid) {
    return null;
  }

  const roleRows = await db
    .select({ role: userRoles.role })
    .from(userRoles)
    .where(eq(userRoles.userId, userRow.id));

  const roles = roleRows.map((r) => r.role as StaffRole);
  const rawToken = generateRandomToken(32);
  const tokenHash = hashSessionToken(rawToken);
  const csrfToken = generateRandomToken(24);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  const [sessionRow] = await db
    .insert(authSessions)
    .values({
      tokenHash,
      userId: userRow.id,
      realm: "STAFF",
      csrfSecret: csrfToken,
      expiresAt,
    })
    .returning({ id: authSessions.id });

  if (!sessionRow) {
    throw new Error("Failed to create staff session");
  }

  await recordAudit(db, {
    actorUserId: userRow.id,
    action: "STAFF_LOGIN",
    objectType: "AUTH_SESSION",
    objectId: sessionRow.id,
    requestId: input.requestId ?? null,
    safeChanges: { roles },
  });

  return {
    rawToken,
    session: {
      sessionId: sessionRow.id,
      csrfToken,
      user: {
        id: userRow.id,
        login: userRow.loginNormalized,
        displayName: userRow.displayName,
        roles,
      },
    },
  };
}

export async function resolveStaffSession(
  db: ElixirDb,
  rawToken: string,
): Promise<AuthenticatedStaffSession | null> {
  const tokenHash = hashSessionToken(rawToken);
  const now = new Date();

  const [row] = await db
    .select({
      sessionId: authSessions.id,
      csrfSecret: authSessions.csrfSecret,
      userId: users.id,
      login: users.loginNormalized,
      displayName: users.displayName,
      active: users.active,
    })
    .from(authSessions)
    .innerJoin(users, eq(authSessions.userId, users.id))
    .where(
      and(
        eq(authSessions.tokenHash, tokenHash),
        eq(authSessions.realm, "STAFF"),
        isNull(authSessions.revokedAt),
        gt(authSessions.expiresAt, now),
      ),
    )
    .limit(1);

  if (!row || !row.active) {
    return null;
  }

  // ADR-04: Always load live roles from DB on each request so revocations take immediate effect.
  const roleRows = await db
    .select({ role: userRoles.role })
    .from(userRoles)
    .where(eq(userRoles.userId, row.userId));

  await db
    .update(authSessions)
    .set({ lastSeenAt: now })
    .where(eq(authSessions.id, row.sessionId));

  return {
    sessionId: row.sessionId,
    csrfToken: row.csrfSecret,
    user: {
      id: row.userId,
      login: row.login,
      displayName: row.displayName,
      roles: roleRows.map((r) => r.role as StaffRole),
    },
  };
}

export async function revokeStaffSession(
  db: ElixirDb,
  input: { sessionId: string; userId: string; requestId?: string },
): Promise<void> {
  await db
    .update(authSessions)
    .set({ revokedAt: new Date() })
    .where(eq(authSessions.id, input.sessionId));

  await recordAudit(db, {
    actorUserId: input.userId,
    action: "STAFF_LOGOUT",
    objectType: "AUTH_SESSION",
    objectId: input.sessionId,
    requestId: input.requestId ?? null,
  });
}
