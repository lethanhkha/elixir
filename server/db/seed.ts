import "dotenv/config";
import argon2 from "argon2";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema/index.js";

const DEMO_STAFF_PASSWORD = process.env.DEMO_STAFF_PASSWORD ?? "ElixirDemo#2026";

async function seed() {
  const databaseUrl =
    process.env.DATABASE_URL ??
    "postgres://elixir:elixir_dev@localhost:15432/elixir_db";
  const pool = new pg.Pool({ connectionString: databaseUrl, max: 2 });
  const db = drizzle(pool, { schema });

  try {
    await db.transaction(async (tx) => {
      // 1. Shop Config singleton
      await tx
        .insert(schema.shopConfig)
        .values({
          id: 1,
          brandName: "Elixir · Flavor Lab",
          currency: "VND",
          timezone: "Asia/Ho_Chi_Minh",
          openHour: "07:00",
          closeHour: "22:00",
          pickupNoticeMinutes: 15,
        })
        .onConflictDoNothing();

      // 2. 8 Dining Tables (B01..B08)
      for (let i = 1; i <= 8; i++) {
        const code = `B0${i}`;
        await tx
          .insert(schema.diningTables)
          .values({
            code,
            label: `Bàn ${i}`,
            qrPublicId: `elixir-table-${code.toLowerCase()}`,
            active: true,
          })
          .onConflictDoNothing();
      }

      // 3. 5 Demo Staff Users (argon2id)
      const staffSeeds: Array<{
        login: string;
        displayName: string;
        role: "OWNER" | "MANAGER" | "CASHIER" | "BARISTA" | "INVENTORY";
      }> = [
        { login: "owner", displayName: "Minh Anh (Chủ quán)", role: "OWNER" },
        { login: "manager", displayName: "Hoàng Nam (Quản lý)", role: "MANAGER" },
        { login: "cashier", displayName: "Thu Hà (Thu ngân)", role: "CASHIER" },
        { login: "barista", displayName: "Gia Bảo (Pha chế)", role: "BARISTA" },
        { login: "inventory", displayName: "Khánh Linh (Kho)", role: "INVENTORY" },
      ];

      const passwordHash = await argon2.hash(DEMO_STAFF_PASSWORD, {
        type: argon2.argon2id,
      });

      for (const s of staffSeeds) {
        await tx
          .insert(schema.users)
          .values({
            loginNormalized: s.login,
            displayName: s.displayName,
            passwordHash,
            kind: "STAFF",
            active: true,
          })
          .onConflictDoNothing();

        const [userRow] = await tx
          .select()
          .from(schema.users)
          .where(eq(schema.users.loginNormalized, s.login))
          .limit(1);

        if (userRow) {
          await tx
            .insert(schema.userRoles)
            .values({ userId: userRow.id, role: s.role })
            .onConflictDoNothing();
        }
      }

      // 4. 5 Categories
      const categorySeeds = [
        { code: "CAT-FRUIT-TEA", name: "Trà trái cây", sortOrder: 1 },
        { code: "CAT-COFFEE", name: "Cà phê", sortOrder: 2 },
        { code: "CAT-JUICE", name: "Nước ép", sortOrder: 3 },
        { code: "CAT-SMOOTHIE", name: "Sinh tố", sortOrder: 4 },
        { code: "CAT-BOTTLED", name: "Đồ uống đóng chai", sortOrder: 5 },
      ] as const;

      for (const c of categorySeeds) {
        await tx
          .insert(schema.productCategories)
          .values(c)
          .onConflictDoNothing();
      }

      const categoryRows = await tx.select().from(schema.productCategories);
      const catByCode = new Map(categoryRows.map((c) => [c.code, c.id]));

      // 5. Option Groups & Values
      const optionGroupSeeds = [
        { code: "OPT-SUGAR", name: "Mức đường", minChoices: 1, maxChoices: 1 },
        { code: "OPT-ICE", name: "Mức đá", minChoices: 1, maxChoices: 1 },
        { code: "OPT-TOPPING", name: "Topping", minChoices: 0, maxChoices: 2 },
      ];

      for (const og of optionGroupSeeds) {
        await tx.insert(schema.optionGroups).values(og).onConflictDoNothing();
      }

      const ogRows = await tx.select().from(schema.optionGroups);
      const ogByCode = new Map(ogRows.map((g) => [g.code, g.id]));

      const optionValueSeeds = [
        {
          groupCode: "OPT-SUGAR",
          code: "SUGAR-100",
          name: "Đường chuẩn (100%)",
          extraPriceVnd: 0n,
          isDefault: true,
          sortOrder: 1,
        },
        {
          groupCode: "OPT-SUGAR",
          code: "SUGAR-50",
          name: "Ít đường (50%)",
          extraPriceVnd: 0n,
          isDefault: false,
          sortOrder: 2,
        },
        {
          groupCode: "OPT-SUGAR",
          code: "SUGAR-0",
          name: "Không đường (0%)",
          extraPriceVnd: 0n,
          isDefault: false,
          sortOrder: 3,
        },
        {
          groupCode: "OPT-ICE",
          code: "ICE-100",
          name: "Đá chuẩn",
          extraPriceVnd: 0n,
          isDefault: true,
          sortOrder: 1,
        },
        {
          groupCode: "OPT-ICE",
          code: "ICE-50",
          name: "Ít đá",
          extraPriceVnd: 0n,
          isDefault: false,
          sortOrder: 2,
        },
        {
          groupCode: "OPT-TOPPING",
          code: "TOP-CRYSTAL",
          name: "Thêm topping (thạch/trân châu)",
          extraPriceVnd: 5000n,
          isDefault: false,
          sortOrder: 1,
        },
      ];

      for (const ov of optionValueSeeds) {
        const groupId = ogByCode.get(ov.groupCode);
        if (!groupId) continue;
        await tx
          .insert(schema.optionValues)
          .values({
            groupId,
            code: ov.code,
            name: ov.name,
            extraPriceVnd: ov.extraPriceVnd,
            isDefault: ov.isDefault,
            sortOrder: ov.sortOrder,
          })
          .onConflictDoNothing();
      }

      // 6. 10 Products (2 per category)
      const productSeeds: Array<{
        code: string;
        categoryCode: string;
        name: string;
        description: string;
        imageKey: string;
        flavorTone: "mango" | "espresso" | "avocado" | "citrus" | "botanical";
        isConfigurable: boolean;
        temporarilyUnavailable: boolean;
        sortOrder: number;
        variants: Array<{ sizeCode: string; label: string; basePriceVnd: bigint }>;
      }> = [
        {
          code: "DRINK-MANGO",
          categoryCode: "CAT-FRUIT-TEA",
          name: "Trà xoài",
          description: "Trà nhài ủ lạnh kết hợp puree xoài chín vàng tươi mát.",
          imageKey: "/images/products/tra-xoai.jpg",
          flavorTone: "mango",
          isConfigurable: true,
          temporarilyUnavailable: false,
          sortOrder: 1,
          variants: [
            { sizeCode: "M", label: "Size M", basePriceVnd: 39000n },
            { sizeCode: "L", label: "Size L", basePriceVnd: 45000n },
          ],
        },
        {
          code: "DRINK-YUZU",
          categoryCode: "CAT-FRUIT-TEA",
          name: "Trà cam chanh dây",
          description: "Hương cam vàng thanh mát hòa cùng chanh dây và trà ô long.",
          imageKey: "/images/products/tra-cam-chanh-day.jpg",
          flavorTone: "citrus",
          isConfigurable: true,
          temporarilyUnavailable: false,
          sortOrder: 2,
          variants: [
            { sizeCode: "M", label: "Size M", basePriceVnd: 38000n },
            { sizeCode: "L", label: "Size L", basePriceVnd: 44000n },
          ],
        },
        {
          code: "DRINK-COFFEE-MILK",
          categoryCode: "CAT-COFFEE",
          name: "Cà phê sữa đá",
          description: "Robusta rang mộc pha phin đậm vị cân bằng cùng sữa đặc.",
          imageKey: "/images/products/ca-phe-sua-da.jpg",
          flavorTone: "espresso",
          isConfigurable: true,
          temporarilyUnavailable: false,
          sortOrder: 3,
          variants: [
            { sizeCode: "M", label: "Size M", basePriceVnd: 35000n },
            { sizeCode: "L", label: "Size L", basePriceVnd: 42000n },
          ],
        },
        {
          code: "DRINK-COLD-BREW",
          categoryCode: "CAT-COFFEE",
          name: "Cold Brew cam sả",
          description: "Cà phê ủ lạnh 16 giờ, hậu vị thanh cùng lát cam tươi.",
          imageKey: "/images/products/cold-brew-cam-sa.jpg",
          flavorTone: "espresso",
          isConfigurable: true,
          temporarilyUnavailable: false,
          sortOrder: 4,
          variants: [
            { sizeCode: "M", label: "Size M", basePriceVnd: 45000n },
            { sizeCode: "L", label: "Size L", basePriceVnd: 52000n },
          ],
        },
        {
          code: "DRINK-JUICE-PINEAPPLE",
          categoryCode: "CAT-JUICE",
          name: "Nước ép dứa chanh leo",
          description: "Ép lạnh nguyên chất 100% từ dứa mật và chanh leo.",
          imageKey: "/images/products/nuoc-ep-dua-chanh-leo.jpg",
          flavorTone: "citrus",
          isConfigurable: true,
          temporarilyUnavailable: false,
          sortOrder: 5,
          variants: [
            { sizeCode: "M", label: "Size M", basePriceVnd: 40000n },
            { sizeCode: "L", label: "Size L", basePriceVnd: 48000n },
          ],
        },
        {
          code: "DRINK-JUICE-WATERMELON",
          categoryCode: "CAT-JUICE",
          name: "Nước ép dưa hấu bạc hà",
          description: "Thanh nhiệt nhẹ dịu từ dưa hấu đỏ và lá bạc hà tươi.",
          imageKey: "/images/products/nuoc-ep-dua-hau-bac-ha.jpg",
          flavorTone: "botanical",
          isConfigurable: true,
          temporarilyUnavailable: true, // Demo temporarily unavailable state on C02
          sortOrder: 6,
          variants: [
            { sizeCode: "M", label: "Size M", basePriceVnd: 38000n },
          ],
        },
        {
          code: "DRINK-AVOCADO",
          categoryCode: "CAT-SMOOTHIE",
          name: "Sinh tố bơ",
          description: "Bơ sáp Đắk Lắk xay mịn cùng sữa tươi thanh trùng.",
          imageKey: "/images/products/sinh-to-bo.jpg",
          flavorTone: "avocado",
          isConfigurable: true,
          temporarilyUnavailable: false,
          sortOrder: 7,
          variants: [
            { sizeCode: "M", label: "Size M", basePriceVnd: 45000n },
            { sizeCode: "L", label: "Size L", basePriceVnd: 52000n },
          ],
        },
        {
          code: "DRINK-SMOOTHIE-MANGO",
          categoryCode: "CAT-SMOOTHIE",
          name: "Sinh tố xoài sữa chua",
          description: "Xoài cát chín hòa quyện sữa chua Hy Lạp béo nhẹ.",
          imageKey: "/images/products/sinh-to-xoai-sua-chua.jpg",
          flavorTone: "mango",
          isConfigurable: true,
          temporarilyUnavailable: false,
          sortOrder: 8,
          variants: [
            { sizeCode: "M", label: "Size M", basePriceVnd: 46000n },
            { sizeCode: "L", label: "Size L", basePriceVnd: 54000n },
          ],
        },
        {
          code: "DRINK-WATER",
          categoryCode: "CAT-BOTTLED",
          name: "Nước suối đóng chai",
          description: "Nước khoáng thiên nhiên ướp lạnh 500ml.",
          imageKey: "/images/products/nuoc-suoi.jpg",
          flavorTone: "botanical",
          isConfigurable: false,
          temporarilyUnavailable: false,
          sortOrder: 9,
          variants: [
            { sizeCode: "BOTTLE", label: "Chai 500ml", basePriceVnd: 15000n },
          ],
        },
        {
          code: "DRINK-KOMBUCHA",
          categoryCode: "CAT-BOTTLED",
          name: "Kombucha lựu đỏ đóng chai",
          description: "Trà lên men tự nhiên đóng chai thủy tinh 330ml.",
          imageKey: "/images/products/kombucha-luu-do.jpg",
          flavorTone: "citrus",
          isConfigurable: false,
          temporarilyUnavailable: false,
          sortOrder: 10,
          variants: [
            { sizeCode: "BOTTLE", label: "Chai 330ml", basePriceVnd: 35000n },
          ],
        },
        {
          code: "DRINK-PEACH-TEA",
          categoryCode: "CAT-FRUIT-TEA",
          name: "Trà đào cam sả",
          description:
            "Hồng trà ủ lạnh cùng đào ngâm giòn, sả đập dập và lát cam vàng thơm dịu.",
          imageKey: "/images/products/tra-dao-cam-sa.jpg",
          flavorTone: "citrus",
          isConfigurable: true,
          temporarilyUnavailable: false,
          sortOrder: 11,
          variants: [
            { sizeCode: "M", label: "Size M", basePriceVnd: 39000n },
            { sizeCode: "L", label: "Size L", basePriceVnd: 45000n },
          ],
        },
        {
          code: "DRINK-LYCHEE-TEA",
          categoryCode: "CAT-FRUIT-TEA",
          name: "Trà vải hoa nhài",
          description:
            "Trà lài Bảo Lộc thanh mát kết hợp vải thiều ngọt giòn và lá bạc hà tươi.",
          imageKey: "/images/products/tra-vai-hoa-nhai.jpg",
          flavorTone: "botanical",
          isConfigurable: true,
          temporarilyUnavailable: false,
          sortOrder: 12,
          variants: [
            { sizeCode: "M", label: "Size M", basePriceVnd: 42000n },
            { sizeCode: "L", label: "Size L", basePriceVnd: 48000n },
          ],
        },
        {
          code: "DRINK-BAC-XIU-SALT",
          categoryCode: "CAT-COFFEE",
          name: "Bạc xỉu kem muối",
          description:
            "Sữa tươi béo dịu hòa Robusta rang mộc, phủ lớp kem muối biển mịn mặn ngọt cân bằng.",
          imageKey: "/images/products/bac-xiu-kem-muoi.jpg",
          flavorTone: "espresso",
          isConfigurable: true,
          temporarilyUnavailable: false,
          sortOrder: 13,
          variants: [
            { sizeCode: "M", label: "Size M", basePriceVnd: 42000n },
            { sizeCode: "L", label: "Size L", basePriceVnd: 49000n },
          ],
        },
        {
          code: "DRINK-COCONUT-COFFEE",
          categoryCode: "CAT-COFFEE",
          name: "Cà phê cốt dừa",
          description:
            "Espresso đậm vị rót trên lớp cốt dừa xay đá mịn béo thơm đặc trưng.",
          imageKey: "/images/products/ca-phe-cot-dua.jpg",
          flavorTone: "espresso",
          isConfigurable: true,
          temporarilyUnavailable: false,
          sortOrder: 14,
          variants: [
            { sizeCode: "M", label: "Size M", basePriceVnd: 45000n },
            { sizeCode: "L", label: "Size L", basePriceVnd: 52000n },
          ],
        },
        {
          code: "DRINK-JUICE-CARROT-ORANGE",
          categoryCode: "CAT-JUICE",
          name: "Nước ép cam cà rốt mật ong",
          description:
            "Ép lạnh nguyên chất từ cam vàng mọng nước, cà rốt Đà Lạt và mật ong hoa cà phê.",
          imageKey: "/images/products/nuoc-ep-cam-ca-rot.jpg",
          flavorTone: "citrus",
          isConfigurable: true,
          temporarilyUnavailable: false,
          sortOrder: 15,
          variants: [
            { sizeCode: "M", label: "Size M", basePriceVnd: 42000n },
            { sizeCode: "L", label: "Size L", basePriceVnd: 49000n },
          ],
        },
        {
          code: "DRINK-JUICE-PINK-GUAVA",
          categoryCode: "CAT-JUICE",
          name: "Nước ép ổi hồng xí muội",
          description:
            "Ổi hồng chín tự nhiên ép lạnh giữ trọn hương thơm, điểm nhẹ vị xí muội chua mặn giải nhiệt.",
          imageKey: "/images/products/nuoc-ep-oi-hong.jpg",
          flavorTone: "botanical",
          isConfigurable: true,
          temporarilyUnavailable: false,
          sortOrder: 16,
          variants: [
            { sizeCode: "M", label: "Size M", basePriceVnd: 40000n },
            { sizeCode: "L", label: "Size L", basePriceVnd: 47000n },
          ],
        },
        {
          code: "DRINK-MATCHA-LATTE",
          categoryCode: "CAT-SMOOTHIE",
          name: "Matcha Latte đá",
          description:
            "Bột Matcha Uji đánh chổi Chasen thủ công phân tầng cùng sữa tươi thanh trùng mát lạnh.",
          imageKey: "/images/products/matcha-latte.jpg",
          flavorTone: "avocado",
          isConfigurable: true,
          temporarilyUnavailable: false,
          sortOrder: 17,
          variants: [
            { sizeCode: "M", label: "Size M", basePriceVnd: 48000n },
            { sizeCode: "L", label: "Size L", basePriceVnd: 55000n },
          ],
        },
        {
          code: "DRINK-SMOOTHIE-STRAWBERRY",
          categoryCode: "CAT-SMOOTHIE",
          name: "Sinh tố dâu tây sữa chua",
          description:
            "Dâu tây Đà Lạt tươi xay mịn cùng sữa chua Hy Lạp chua dịu, ngọt thanh tự nhiên.",
          imageKey: "/images/products/sinh-to-dau-tay.jpg",
          flavorTone: "citrus",
          isConfigurable: true,
          temporarilyUnavailable: false,
          sortOrder: 18,
          variants: [
            { sizeCode: "M", label: "Size M", basePriceVnd: 48000n },
            { sizeCode: "L", label: "Size L", basePriceVnd: 55000n },
          ],
        },
        {
          code: "DRINK-OOLONG-BOTTLE",
          categoryCode: "CAT-BOTTLED",
          name: "Trà Ô Long sữa đóng chai",
          description:
            "Trà Ô Long Đà Lạt rang nhẹ ủ lạnh hòa sữa tươi béo thanh, đóng chai thủy tinh 330ml.",
          imageKey: "/images/products/tra-olong-sua-chai.jpg",
          flavorTone: "espresso",
          isConfigurable: false,
          temporarilyUnavailable: false,
          sortOrder: 19,
          variants: [
            { sizeCode: "BOTTLE", label: "Chai 330ml", basePriceVnd: 42000n },
          ],
        },
        {
          code: "DRINK-COLDBREW-BOTTLE",
          categoryCode: "CAT-BOTTLED",
          name: "Cold Brew nguyên bản đóng chai",
          description:
            "100% Arabica Cầu Đất ủ lạnh 18 giờ, vị chua thanh hương quả mọng, đóng chai 330ml.",
          imageKey: "/images/products/cold-brew-chai.jpg",
          flavorTone: "espresso",
          isConfigurable: false,
          temporarilyUnavailable: false,
          sortOrder: 20,
          variants: [
            { sizeCode: "BOTTLE", label: "Chai 330ml", basePriceVnd: 45000n },
          ],
        },
        {
          code: "DRINK-LOTUS-GOLD",
          categoryCode: "CAT-FRUIT-TEA",
          name: "Trà sen vàng củ năng",
          description:
            "Trà ô long thanh dịu kết hợp hạt sen vàng bùi béo, củ năng giòn sần sật và lớp kem sữa mịn.",
          imageKey: "/images/products/tra-sen-vang.jpg",
          flavorTone: "citrus",
          isConfigurable: true,
          temporarilyUnavailable: false,
          sortOrder: 21,
          variants: [
            { sizeCode: "M", label: "Size M", basePriceVnd: 45000n },
            { sizeCode: "L", label: "Size L", basePriceVnd: 52000n },
          ],
        },
        {
          code: "DRINK-LONGAN-LOTUS",
          categoryCode: "CAT-FRUIT-TEA",
          name: "Trà lài nhãn sen",
          description:
            "Trà lài Bảo Lộc thơm thanh hòa cùng nhãn lồng giòn ngọt và hạt sen tươi.",
          imageKey: "/images/products/tra-lai-nhan-sen.jpg",
          flavorTone: "botanical",
          isConfigurable: true,
          temporarilyUnavailable: false,
          sortOrder: 22,
          variants: [
            { sizeCode: "M", label: "Size M", basePriceVnd: 45000n },
            { sizeCode: "L", label: "Size L", basePriceVnd: 52000n },
          ],
        },
        {
          code: "DRINK-OOLONG-STRAWBERRY",
          categoryCode: "CAT-FRUIT-TEA",
          name: "Trà ô long dâu tươi",
          description:
            "Cốt trà ô long đậm hương kết hợp puree dâu tây Đà Lạt và lát dâu tươi chua ngọt cân bằng.",
          imageKey: "/images/products/tra-olong-dau.jpg",
          flavorTone: "citrus",
          isConfigurable: true,
          temporarilyUnavailable: false,
          sortOrder: 23,
          variants: [
            { sizeCode: "M", label: "Size M", basePriceVnd: 48000n },
            { sizeCode: "L", label: "Size L", basePriceVnd: 55000n },
          ],
        },
        {
          code: "DRINK-PINEAPPLE-PALM",
          categoryCode: "CAT-FRUIT-TEA",
          name: "Trà lài đác thơm",
          description:
            "Trà nhài ủ lạnh thanh mát cùng dứa mật ngọt thơm và hạt đác dẻo giòn tự nhiên.",
          imageKey: "/images/products/tra-lai-dac-thom.jpg",
          flavorTone: "mango",
          isConfigurable: true,
          temporarilyUnavailable: false,
          sortOrder: 24,
          variants: [
            { sizeCode: "M", label: "Size M", basePriceVnd: 46000n },
            { sizeCode: "L", label: "Size L", basePriceVnd: 54000n },
          ],
        },
      ];

      for (const p of productSeeds) {
        const categoryId = catByCode.get(p.categoryCode);
        if (!categoryId) continue;

        await tx
          .insert(schema.products)
          .values({
            code: p.code,
            categoryId,
            name: p.name,
            description: p.description,
            imageKey: p.imageKey,
            flavorTone: p.flavorTone,
            isConfigurable: p.isConfigurable,
            temporarilyUnavailable: p.temporarilyUnavailable,
            sortOrder: p.sortOrder,
          })
          .onConflictDoUpdate({
            target: schema.products.code,
            set: { imageKey: p.imageKey },
          });

        const [productRow] = await tx
          .select()
          .from(schema.products)
          .where(eq(schema.products.code, p.code))
          .limit(1);

        if (!productRow) continue;

        for (const v of p.variants) {
          await tx
            .insert(schema.productVariants)
            .values({
              productId: productRow.id,
              sizeCode: v.sizeCode,
              label: v.label,
              basePriceVnd: v.basePriceVnd,
            })
            .onConflictDoNothing();
        }

        if (p.isConfigurable) {
          const groupCodes = ["OPT-SUGAR", "OPT-ICE", "OPT-TOPPING"];
          for (let idx = 0; idx < groupCodes.length; idx++) {
            const gId = ogByCode.get(groupCodes[idx]!);
            if (!gId) continue;
            await tx
              .insert(schema.productOptionGroups)
              .values({
                productId: productRow.id,
                groupId: gId,
                displayOrder: idx + 1,
              })
              .onConflictDoNothing();
          }
        }
      }

      // 7. Canonical Inventory Items & Opening Lot (demo-scenarios.md D-01)
      const invSeeds: Array<{
        sku: string;
        name: string;
        baseUnit: "G" | "ML" | "UNIT";
        kind: "RAW" | "SEMI_FINISHED" | "PACKAGING" | "BOTTLED";
        lowStockThreshold: string;
      }> = [
        {
          sku: "INV-MANGO-RAW",
          name: "Xoài nguyên liệu",
          baseUnit: "G",
          kind: "RAW",
          lowStockThreshold: "1000",
        },
        {
          sku: "INV-PUREE-MANGO",
          name: "Puree xoài",
          baseUnit: "G",
          kind: "SEMI_FINISHED",
          lowStockThreshold: "500",
        },
        {
          sku: "INV-TEA-BASE",
          name: "Trà nền",
          baseUnit: "ML",
          kind: "SEMI_FINISHED",
          lowStockThreshold: "1000",
        },
        {
          sku: "INV-SYRUP",
          name: "Syrup đường",
          baseUnit: "ML",
          kind: "RAW",
          lowStockThreshold: "500",
        },
        {
          sku: "INV-TOPPING",
          name: "Topping thạch/trân châu",
          baseUnit: "G",
          kind: "RAW",
          lowStockThreshold: "300",
        },
        {
          sku: "INV-CUP-SET",
          name: "Bộ ly/nắp/ống hút",
          baseUnit: "UNIT",
          kind: "PACKAGING",
          lowStockThreshold: "50",
        },
      ];

      for (const item of invSeeds) {
        await tx
          .insert(schema.inventoryItems)
          .values(item)
          .onConflictDoNothing();
      }

      const invRows = await tx.select().from(schema.inventoryItems);
      const invBySku = new Map(invRows.map((i) => [i.sku, i.id]));

      await tx
        .insert(schema.stockDocuments)
        .values({
          code: "DOC-OPENING-01",
          type: "RECEIPT",
          state: "POSTED",
          note: "Tồn đầu kỳ demo theo demo-scenarios.md",
          postedAt: new Date(),
        })
        .onConflictDoNothing();

      const [openingDoc] = await tx
        .select()
        .from(schema.stockDocuments)
        .where(eq(schema.stockDocuments.code, "DOC-OPENING-01"))
        .limit(1);

      const lotSeeds = [
        {
          code: "LOT-MANGO-01",
          sku: "INV-MANGO-RAW",
          qty: "10000.000000",
          value: "300000.000000",
        },
        {
          code: "LOT-PUREE-01",
          sku: "INV-PUREE-MANGO",
          qty: "6000.000000",
          value: "300000.000000",
        },
        {
          code: "LOT-TEA-01",
          sku: "INV-TEA-BASE",
          qty: "10000.000000",
          value: "50000.000000",
        },
        {
          code: "LOT-SYRUP-01",
          sku: "INV-SYRUP",
          qty: "2000.000000",
          value: "60000.000000",
        },
        {
          code: "LOT-TOPPING-01",
          sku: "INV-TOPPING",
          qty: "2000.000000",
          value: "100000.000000",
        },
        {
          code: "LOT-CUP-01",
          sku: "INV-CUP-SET",
          qty: "200.000000",
          value: "300000.000000",
        },
      ];

      for (let i = 0; i < lotSeeds.length; i++) {
        const l = lotSeeds[i]!;
        const itemId = invBySku.get(l.sku);
        if (!itemId) continue;

        await tx
          .insert(schema.lots)
          .values({
            code: l.code,
            itemId,
            receivedAt: new Date(),
            expiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
            initialQty: l.qty,
            initialValue: l.value,
            remainingQty: l.qty,
            remainingValue: l.value,
            reservedQty: "0.000000",
            state: "AVAILABLE",
          })
          .onConflictDoNothing();

        const [lotRow] = await tx
          .select()
          .from(schema.lots)
          .where(eq(schema.lots.code, l.code))
          .limit(1);

        if (openingDoc && lotRow) {
          await tx
            .insert(schema.stockMovements)
            .values({
              documentId: openingDoc.id,
              lotId: lotRow.id,
              lineNo: i + 1,
              qtyDelta: l.qty,
              valueDelta: l.value,
            })
            .onConflictDoNothing();
        }
      }

      // 8. Canonical Recipe RECIPE-MANGO-L-V1 (demo-scenarios.md)
      const [mangoProd] = await tx
        .select()
        .from(schema.products)
        .where(eq(schema.products.code, "DRINK-MANGO"))
        .limit(1);

      if (mangoProd) {
        const [mangoL] = await tx
          .select()
          .from(schema.productVariants)
          .where(
            and(
              eq(schema.productVariants.productId, mangoProd.id),
              eq(schema.productVariants.sizeCode, "L"),
            ),
          )
          .limit(1);

        if (mangoL) {
          await tx
            .insert(schema.recipeVersions)
            .values({
              code: "RECIPE-MANGO-L-V1",
              variantId: mangoL.id,
              revision: 1,
              state: "PUBLISHED",
              effectiveAt: new Date(),
            })
            .onConflictDoNothing();

          const [recipeRow] = await tx
            .select()
            .from(schema.recipeVersions)
            .where(eq(schema.recipeVersions.code, "RECIPE-MANGO-L-V1"))
            .limit(1);

          if (recipeRow) {
            await tx
              .update(schema.productVariants)
              .set({ activeRecipeVersionId: recipeRow.id })
              .where(eq(schema.productVariants.id, mangoL.id));

            const compSeeds = [
              { sku: "INV-PUREE-MANGO", qtyBase: "100.000000" },
              { sku: "INV-TEA-BASE", qtyBase: "200.000000" },
              { sku: "INV-SYRUP", qtyBase: "20.000000" },
              { sku: "INV-CUP-SET", qtyBase: "1.000000" },
            ];
            for (const c of compSeeds) {
              const itemId = invBySku.get(c.sku);
              if (!itemId) continue;
              await tx
                .insert(schema.recipeComponents)
                .values({
                  recipeVersionId: recipeRow.id,
                  inventoryItemId: itemId,
                  qtyBase: c.qtyBase,
                })
                .onConflictDoNothing();
            }

            // Topping option effect: +40g topping; Ít đường: -10ml syrup
            const toppingGroupId = ogByCode.get("OPT-TOPPING");
            const sugarGroupId = ogByCode.get("OPT-SUGAR");
            const toppingItemId = invBySku.get("INV-TOPPING");
            const syrupItemId = invBySku.get("INV-SYRUP");

            if (toppingGroupId && toppingItemId) {
              const [topVal] = await tx
                .select()
                .from(schema.optionValues)
                .where(
                  and(
                    eq(schema.optionValues.groupId, toppingGroupId),
                    eq(schema.optionValues.code, "TOP-CRYSTAL"),
                  ),
                )
                .limit(1);
              if (topVal) {
                await tx
                  .insert(schema.recipeOptionEffects)
                  .values({
                    recipeVersionId: recipeRow.id,
                    optionValueId: topVal.id,
                    inventoryItemId: toppingItemId,
                    qtyDelta: "40.000000",
                  })
                  .onConflictDoNothing();
              }
            }

            if (sugarGroupId && syrupItemId) {
              const [lessSugarVal] = await tx
                .select()
                .from(schema.optionValues)
                .where(
                  and(
                    eq(schema.optionValues.groupId, sugarGroupId),
                    eq(schema.optionValues.code, "SUGAR-50"),
                  ),
                )
                .limit(1);
              if (lessSugarVal) {
                await tx
                  .insert(schema.recipeOptionEffects)
                  .values({
                    recipeVersionId: recipeRow.id,
                    optionValueId: lessSugarVal.id,
                    inventoryItemId: syrupItemId,
                    qtyDelta: "-10.000000",
                  })
                  .onConflictDoNothing();
              }
            }
          }
        }
      }
      // 9. Demo Promotion ELIXIR10K (Release C)
      await tx
        .insert(schema.promotions)
        .values({
          code: "ELIXIR10K",
          name: "Giảm 10.000đ cho đơn từ 40.000đ",
          type: "FIXED",
          value: 10000n,
          minOrderVnd: 40000n,
          usageLimit: 100,
          active: true,
        })
        .onConflictDoNothing();
    });

    const [catCount, prodCount, tableCount, userCount] = await Promise.all([
      db.select().from(schema.productCategories),
      db.select().from(schema.products),
      db.select().from(schema.diningTables),
      db.select().from(schema.users),
    ]);

    console.log(
      `[seed] Complete -> categories=${catCount.length}, products=${prodCount.length}, tables=${tableCount.length}, users=${userCount.length}`,
    );
  } finally {
    await pool.end();
  }
}

seed().catch((err) => {
  console.error("[seed] Failed:", err);
  process.exit(1);
});
