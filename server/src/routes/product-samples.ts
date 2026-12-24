import { Router } from "express";
import type { ProductSampleReadRepository } from "../repositories/product-sample-read.ts";

export function createProductSamplesRouter(
  repository: ProductSampleReadRepository,
) {
  const router = Router();

  router.get("/", async (_request, response) => {
    response.status(200).json({ samples: await repository.list() });
  });

  return router;
}
