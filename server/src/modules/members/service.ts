import {
  type LoyaltySummary,
  type MemberAuthResponse,
  MemberLoginRequestSchema,
  MemberRegisterRequestSchema,
} from "@elixir/contracts";
import argon2 from "argon2";
import { and, desc, eq } from "drizzle-orm";
import {
  authSessions,
  customers,
  loyaltyAccounts,
  loyaltyEntries,
  memberRecoveryCodes,
  users,
} from "../../../db/schema/index.js";
import type { ElixirDb } from "../../platform/db.js";
import { AppError, isPgUniqueViolation } from "../../platform/errors.js";
import {
  generateRandomToken,
  hashSessionToken,
} from "../../platform/security.js";

const MEMBER_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export async function registerMember(
  db: ElixirDb,
  rawInput: unknown,
): Promise<{ rawSessionToken: string; response: MemberAuthResponse }> {
  const parsed = MemberRegisterRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      422,
      "INVALID_INPUT",
      "Tên đăng nhập >= 3 ký tự và mật khẩu tối thiểu 12 ký tự.",
    );
  }
  const input = parsed.data;
  const loginNormalized = input.username.toLowerCase();
  const passwordHash = await argon2.hash(input.password, {
    type: argon2.argon2id,
  });
  const recoveryCode = `ELX-REC-${generateRandomToken(12).slice(0, 16).toUpperCase()}`;
  const recoveryHash = hashSessionToken(recoveryCode);
  const rawSessionToken = generateRandomToken(32);
  const tokenHash = hashSessionToken(rawSessionToken);
  const csrfSecret = generateRandomToken(24);
  const expiresAt = new Date(Date.now() + MEMBER_TTL_MS);

  try {
    const created = await db.transaction(async (tx) => {
      const [user] = await tx
        .insert(users)
        .values({
          loginNormalized,
          displayName: input.displayName,
          passwordHash,
          kind: "MEMBER",
          active: true,
        })
        .returning();
      if (!user) {
        throw new AppError(500, "INTERNAL_ERROR", "Không thể tạo tài khoản.");
      }

      const [customer] = await tx
        .insert(customers)
        .values({
          userId: user.id,
          displayName: input.displayName,
        })
        .returning();
      if (!customer) {
        throw new AppError(500, "INTERNAL_ERROR", "Không thể tạo hồ sơ khách.");
      }

      await tx.insert(loyaltyAccounts).values({
        customerId: customer.id,
        balancePoints: 0,
      });

      await tx.insert(memberRecoveryCodes).values({
        userId: user.id,
        codeHash: recoveryHash,
      });

      await tx.insert(authSessions).values({
        tokenHash,
        userId: user.id,
        customerId: customer.id,
        realm: "CUSTOMER",
        csrfSecret,
        expiresAt,
      });

      return customer;
    });

    return {
      rawSessionToken,
      response: {
        customerId: created.id,
        displayName: created.displayName,
        csrfToken: csrfSecret,
        recoveryCode,
      },
    };
  } catch (err) {
    if (isPgUniqueViolation(err)) {
      throw new AppError(
        409,
        "USERNAME_TAKEN",
        "Tên đăng nhập đã được sử dụng.",
      );
    }
    throw err;
  }
}

export async function loginMember(
  db: ElixirDb,
  rawInput: unknown,
): Promise<{ rawSessionToken: string; response: MemberAuthResponse }> {
  const parsed = MemberLoginRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(422, "INVALID_INPUT", "Vui lòng nhập đầy đủ thông tin.");
  }
  const loginNormalized = parsed.data.username.toLowerCase();

  const [user] = await db
    .select()
    .from(users)
    .where(
      and(
        eq(users.loginNormalized, loginNormalized),
        eq(users.kind, "MEMBER"),
        eq(users.active, true),
      ),
    )
    .limit(1);

  if (!user) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Sai tài khoản hoặc mật khẩu.");
  }

  const valid = await argon2.verify(user.passwordHash, parsed.data.password);
  if (!valid) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Sai tài khoản hoặc mật khẩu.");
  }

  const [customer] = await db
    .select()
    .from(customers)
    .where(eq(customers.userId, user.id))
    .limit(1);
  if (!customer) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Không tìm thấy hồ sơ thành viên.");
  }

  const rawSessionToken = generateRandomToken(32);
  const tokenHash = hashSessionToken(rawSessionToken);
  const csrfSecret = generateRandomToken(24);
  const expiresAt = new Date(Date.now() + MEMBER_TTL_MS);

  await db.insert(authSessions).values({
    tokenHash,
    userId: user.id,
    customerId: customer.id,
    realm: "CUSTOMER",
    csrfSecret,
    expiresAt,
  });

  return {
    rawSessionToken,
    response: {
      customerId: customer.id,
      displayName: customer.displayName,
      csrfToken: csrfSecret,
    },
  };
}

export async function getMemberLoyalty(
  db: ElixirDb,
  customerId: string,
): Promise<LoyaltySummary> {
  const [customer] = await db
    .select()
    .from(customers)
    .where(eq(customers.id, customerId))
    .limit(1);
  if (!customer) {
    throw new AppError(404, "NOT_FOUND", "Không tìm thấy khách hàng.");
  }

  const [account] = await db
    .select()
    .from(loyaltyAccounts)
    .where(eq(loyaltyAccounts.customerId, customerId))
    .limit(1);

  if (!account) {
    return {
      customerId,
      displayName: customer.displayName,
      balancePoints: 0,
      entries: [],
    };
  }

  const entries = await db
    .select()
    .from(loyaltyEntries)
    .where(eq(loyaltyEntries.accountId, account.id))
    .orderBy(desc(loyaltyEntries.createdAt))
    .limit(50);

  return {
    customerId,
    displayName: customer.displayName,
    balancePoints: account.balancePoints,
    entries: entries.map((e) => ({
      id: e.id,
      orderId: e.orderId,
      kind: e.kind,
      signedPoints: e.signedPoints,
      note: e.note,
      createdAt: e.createdAt.toISOString(),
    })),
  };
}
