import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { Hono } from "hono";
import type { ElixirDb } from "../../platform/db.js";
import { AppError } from "../../platform/errors.js";
import {
  type AppVariables,
  requireCsrf,
  requireRoles,
  requireStaffSession,
} from "../identity/middleware.js";

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

const ALLOWED_MIME_TO_EXT: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

const MEDIA_FILENAME_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpe?g|webp)$/i;

function getUploadDir() {
  return path.resolve(process.cwd(), "uploads");
}

function contentTypeForFilename(filename: string) {
  const ext = filename.slice(filename.lastIndexOf(".") + 1).toLowerCase();
  if (ext === "png") return "image/png";
  if (ext === "webp") return "image/webp";
  return "image/jpeg";
}

export function createStaffMediaRoutes(opts: {
  db: ElixirDb;
  sessionCookieName: string;
}) {
  const router = new Hono<{ Variables: AppVariables }>();
  router.use("*", requireStaffSession(opts.db, opts.sessionCookieName));

  router.post(
    "/upload",
    requireCsrf(),
    requireRoles(["MANAGER", "OWNER"]),
    async (c) => {
      let body: Record<string, unknown>;
      try {
        body = await c.req.parseBody();
      } catch {
        throw new AppError(
          400,
          "INVALID_UPLOAD",
          "Dữ liệu tải lên không hợp lệ.",
        );
      }

      const rawFile = body.file;
      const candidate = Array.isArray(rawFile) ? rawFile[0] : rawFile;
      if (
        !candidate ||
        typeof candidate === "string" ||
        typeof (candidate as File).arrayBuffer !== "function"
      ) {
        throw new AppError(
          400,
          "INVALID_UPLOAD",
          "Vui lòng chọn tệp ảnh cần tải lên.",
        );
      }

      const file = candidate as File;
      const mimeType = (file.type ?? "").trim().toLowerCase();
      const ext = ALLOWED_MIME_TO_EXT[mimeType];
      if (!ext) {
        throw new AppError(
          400,
          "INVALID_FILE_TYPE",
          "Chỉ chấp nhận ảnh định dạng PNG, JPEG hoặc WebP.",
        );
      }

      if (file.size > MAX_UPLOAD_BYTES) {
        throw new AppError(
          413,
          "FILE_TOO_LARGE",
          "Ảnh vượt quá dung lượng tối đa 4MB.",
        );
      }

      const bytes = Buffer.from(await file.arrayBuffer());
      if (bytes.byteLength === 0) {
        throw new AppError(400, "EMPTY_FILE", "Tệp ảnh rỗng.");
      }
      if (bytes.byteLength > MAX_UPLOAD_BYTES) {
        throw new AppError(
          413,
          "FILE_TOO_LARGE",
          "Ảnh vượt quá dung lượng tối đa 4MB.",
        );
      }

      const filename = `${randomUUID()}.${ext}`;
      const uploadDir = getUploadDir();
      await mkdir(uploadDir, { recursive: true });
      await writeFile(path.join(uploadDir, filename), bytes);

      return c.json(
        {
          url: `/media/${filename}`,
          filename,
          size: bytes.byteLength,
        },
        201,
      );
    },
  );

  return router;
}

export function createPublicMediaRoutes() {
  const router = new Hono<{ Variables: AppVariables }>();

  router.get("/:filename", async (c) => {
    const filename = c.req.param("filename");
    if (!MEDIA_FILENAME_PATTERN.test(filename)) {
      return c.json(
        {
          error: {
            code: "NOT_FOUND",
            message: "Không tìm thấy tệp.",
            requestId: c.get("requestId"),
          },
        },
        404,
      );
    }

    try {
      const bytes = await readFile(path.join(getUploadDir(), filename));
      return c.body(new Uint8Array(bytes), 200, {
        "Content-Type": contentTypeForFilename(filename),
        "Cache-Control": "public, max-age=31536000, immutable",
      });
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      if (code === "ENOENT" || code === "ENOTDIR" || code === "EISDIR") {
        return c.json(
          {
            error: {
              code: "NOT_FOUND",
              message: "Không tìm thấy tệp.",
              requestId: c.get("requestId"),
            },
          },
          404,
        );
      }
      throw err;
    }
  });

  return router;
}
