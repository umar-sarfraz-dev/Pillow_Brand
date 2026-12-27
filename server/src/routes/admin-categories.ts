import { Router, type Response } from "express";
import { recordAdminAudit } from "../models/audit-log.ts";
import type {
  CategoryAdminRepository,
  UpsertCategoryInput,
} from "../repositories/category-admin.ts";

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function sendCategoryError(
  response: Response,
  status: number,
  code: string,
  message: string,
) {
  response.status(status).json({ error: { code, message } });
}

function isSafeImage(url: string) {
  if (!url || url.includes("..")) return false;
  if (url.startsWith("/images/")) return true;
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === "https:" &&
      parsed.hostname === "res.cloudinary.com" &&
      parsed.pathname.length > 1
    );
  } catch {
    return false;
  }
}

function validateCategoryPayload(
  body: unknown,
): { ok: true; input: UpsertCategoryInput } | { ok: false; message: string } {
  if (typeof body !== "object" || body === null) {
    return { ok: false, message: "Invalid category payload." };
  }

  const record = body as Record<string, unknown>;
  const name = typeof record.name === "string" ? record.name.trim() : "";
  const rawSlug =
    typeof record.slug === "string" ? record.slug.trim().toLowerCase() : "";
  const slug =
    rawSlug ||
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  const description =
    typeof record.description === "string" ? record.description.trim() : "";
  const image = typeof record.image === "string" ? record.image.trim() : "";
  const imageAlt =
    typeof record.imageAlt === "string" ? record.imageAlt.trim() : "";
  const visible = record.visible !== false;
  const sortOrder =
    record.sortOrder === undefined || record.sortOrder === ""
      ? 0
      : Number(record.sortOrder);

  if (name.length < 2 || name.length > 80) {
    return {
      ok: false,
      message: "Category name must be between 2 and 80 characters.",
    };
  }
  if (!SLUG_PATTERN.test(slug) || slug.length > 80) {
    return { ok: false, message: "Enter a valid lowercase category slug." };
  }
  if (description.length > 500) {
    return {
      ok: false,
      message: "Description must be 500 characters or shorter.",
    };
  }
  if (image && !isSafeImage(image)) {
    return {
      ok: false,
      message:
        "Category image must use /images/... or a valid https://res.cloudinary.com/... URL.",
    };
  }
  if (!Number.isSafeInteger(sortOrder) || sortOrder < 0 || sortOrder > 9999) {
    return {
      ok: false,
      message: "Sort order must be a whole number between 0 and 9999.",
    };
  }

  return {
    ok: true,
    input: {
      name,
      slug,
      ...(description ? { description } : {}),
      ...(image ? { image } : {}),
      ...(imageAlt ? { imageAlt } : {}),
      visible,
      sortOrder,
    },
  };
}

export function createAdminCategoriesRouter(
  repository: CategoryAdminRepository,
) {
  const router = Router();

  router.get("/", async (_request, response, next) => {
    try {
      const categories = await repository.listAll();
      response.status(200).json({ categories });
    } catch (error) {
      next(error);
    }
  });

  router.post("/", async (request, response, next) => {
    try {
      const parsed = validateCategoryPayload(request.body);
      if (!parsed.ok) {
        sendCategoryError(response, 400, "INVALID_CATEGORY", parsed.message);
        return;
      }

      const result = await repository.create(parsed.input);
      if (!result.ok) {
        sendCategoryError(response, result.status, result.code, result.message);
        return;
      }

      await recordAdminAudit({
        actor: request.authenticatedUser,
        action: "category.create",
        targetType: "category",
        targetId: result.category.slug,
      });

      response.status(201).json({ category: result.category });
    } catch (error) {
      next(error);
    }
  });

  router.patch("/:id", async (request, response, next) => {
    try {
      const parsed = validateCategoryPayload(request.body);
      if (!parsed.ok) {
        sendCategoryError(response, 400, "INVALID_CATEGORY", parsed.message);
        return;
      }

      const result = await repository.updateById(
        String(request.params.id ?? ""),
        parsed.input,
      );
      if (!result.ok) {
        sendCategoryError(response, result.status, result.code, result.message);
        return;
      }

      await recordAdminAudit({
        actor: request.authenticatedUser,
        action: "category.update",
        targetType: "category",
        targetId: result.category.slug,
      });

      response.status(200).json({ category: result.category });
    } catch (error) {
      next(error);
    }
  });

  router.delete("/:id", async (request, response, next) => {
    try {
      const result = await repository.deleteById(
        String(request.params.id ?? ""),
      );
      if (!result.ok) {
        sendCategoryError(response, result.status, result.code, result.message);
        return;
      }

      await recordAdminAudit({
        actor: request.authenticatedUser,
        action: "category.delete",
        targetType: "category",
        targetId: String(request.params.id ?? ""),
      });

      response.status(200).json({ deleted: true });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
