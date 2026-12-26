import {
  CreatePromotionRequestSchema,
  type PromotionDto,
  UpdatePromotionRequestSchema,
} from "@elixir/contracts";
import { desc, eq } from "drizzle-orm";
import { promotions } from "../../../db/schema/index.js";
import type { ElixirDb } from "../../platform/db.js";
import { AppError, isPgUniqueViolation } from "../../platform/errors.js";

function toDto(row: typeof promotions.$inferSelect): PromotionDto {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    type: row.type,
    value: row.value.toString(),
    minOrderVnd: row.minOrderVnd.toString(),
    usageLimit: row.usageLimit,
    usedCount: row.usedCount,
    active: row.active,
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt ? row.endsAt.toISOString() : null,
  };
}

export async function listPromotions(db: ElixirDb): Promise<PromotionDto[]> {
  const rows = await db
    .select()
    .from(promotions)
    .orderBy(desc(promotions.createdAt));
  return rows.map(toDto);
}

export async function createPromotion(
  db: ElixirDb,
  rawInput: unknown,
): Promise<PromotionDto> {
  const parsed = CreatePromotionRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(422, "INVALID_INPUT", "Dữ liệu khuyến mãi không hợp lệ.");
  }
  const input = parsed.data;
  const code = input.code.toUpperCase();

  try {
    const [row] = await db
      .insert(promotions)
      .values({
        code,
        name: input.name,
        type: input.type,
        value: BigInt(input.value),
        minOrderVnd: BigInt(input.minOrderVnd),
        usageLimit: input.usageLimit ?? null,
        active: input.active,
      })
      .returning();
    if (!row) {
      throw new AppError(500, "INTERNAL_ERROR", "Không thể tạo mã khuyến mãi.");
    }
    return toDto(row);
  } catch (err) {
    if (isPgUniqueViolation(err)) {
      throw new AppError(409, "PROMO_EXISTS", "Mã khuyến mãi đã tồn tại.");
    }
    throw err;
  }
}

export async function updatePromotion(
  db: ElixirDb,
  id: string,
  rawInput: unknown,
): Promise<PromotionDto> {
  const parsed = UpdatePromotionRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(422, "INVALID_INPUT", "Dữ liệu cập nhật không hợp lệ.");
  }
  const updates: Partial<typeof promotions.$inferInsert> = {};
  if (parsed.data.active !== undefined) updates.active = parsed.data.active;
  if (parsed.data.name !== undefined) updates.name = parsed.data.name;
  if (parsed.data.usageLimit !== undefined)
    updates.usageLimit = parsed.data.usageLimit;

  const [row] = await db
    .update(promotions)
    .set(updates)
    .where(eq(promotions.id, id))
    .returning();
  if (!row) {
    throw new AppError(404, "NOT_FOUND", "Không tìm thấy mã khuyến mãi.");
  }
  return toDto(row);
}
