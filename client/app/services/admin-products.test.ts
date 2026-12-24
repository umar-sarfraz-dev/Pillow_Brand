import { describe, expect, it } from "vitest";
import {
  loadAdminProductsPage,
  parseAdminProductForm,
  submitAdminProductAction,
} from "./admin-products.server";

function createProductForm(overrides: Record<string, string> = {}) {
  const form = new FormData();
  const fields: Record<string, string> = {
    intent: "create",
    slug: "neutral-pillow",
    name: "Neutral Pillow",
    category: "pillows",
    description: "",
    images: "/images/pillow.webp | Pillow",
    price: "",
    salePrice: "",
    currency: "",
    sizes: "",
    colours: "",
    stockQuantity: "",
    status: "draft",
    detailsStatus: "coming-soon",
    ...overrides,
  };
  for (const [key, value] of Object.entries(fields)) form.set(key, value);
  return form;
}

function formRequest(form: FormData, cookie?: string) {
  return new Request("http://localhost:5173/admin/products", {
    method: "POST",
    body: form,
    headers: cookie ? { Cookie: cookie } : undefined,
  });
}

describe("admin product form", () => {
  it("parses real prices, verified image paths, and schema-backed size/colour variants", () => {
    const result = parseAdminProductForm(
      createProductForm({
        price: "125.50",
        salePrice: "100",
        currency: "pkr",
        sizes: "Standard, Queen",
        colours: "Cream, Espresso",
        stockQuantity: "0",
        detailsStatus: "complete",
      }),
    );

    expect("error" in result).toBe(false);
    if ("error" in result) return;
    expect(result.product.price).toEqual({ amountMinor: 12550, currency: "PKR" });
    expect(result.product.salePrice).toEqual({
      amountMinor: 10000,
      currency: "PKR",
    });
    expect(result.product.variants).toHaveLength(4);
    expect(result.product.stockQuantity).toBe(0);
    expect(result.product.images).toEqual([
      { url: "/images/pillow.webp", altText: "Pillow" },
    ]);
  });

  it("rejects malformed or contradictory prices and incomplete items marked complete", () => {
    for (const form of [
      createProductForm({ price: "-1", currency: "PKR" }),
      createProductForm({ price: "10.999", currency: "PKR" }),
      createProductForm({ price: "10" }),
      createProductForm({ price: "10", salePrice: "10", currency: "PKR" }),
      createProductForm({ detailsStatus: "complete" }),
      createProductForm({
        detailsStatus: "complete",
        price: "10",
        currency: "PKR",
        images: "",
      }),
      createProductForm({ images: "https://example.test/pillow.webp" }),
      createProductForm({ images: "/images/../secret.webp" }),
      createProductForm({ stockQuantity: "-1" }),
      createProductForm({ stockQuantity: "1.5" }),
    ]) {
      expect(parseAdminProductForm(form)).toHaveProperty("error");
    }
  });

  it("loads only the authenticated admin catalogue and forwards session cookies", async () => {
    const requested: string[] = [];
    const result = await loadAdminProductsPage(
      new Request("http://localhost:5173/admin/products?page=2", {
        headers: { Cookie: "pillow_session=session-token" },
      }),
      async (input, init) => {
        requested.push(String(input));
        expect(new Headers(init?.headers).get("Cookie")).toBe(
          "pillow_session=session-token",
        );
        if (String(input).endsWith("/api/admin/access")) {
          return new Response(JSON.stringify({ access: "granted" }), {
            status: 200,
          });
        }
        return new Response(
          JSON.stringify({
            products: [],
            pagination: { page: 2, limit: 100, total: 0, totalPages: 0 },
          }),
          { status: 200 },
        );
      },
    );

    expect(result.mode).toBe("products");
    expect(requested[1]).toContain("page=2&limit=100");
  });

  it("shows sign-in for unauthenticated users and reports API failures", async () => {
    const login = await loadAdminProductsPage(
      new Request("http://localhost:5173/admin/products"),
      async () => new Response("{}", { status: 401 }),
    );
    const failure = await loadAdminProductsPage(
      new Request("http://localhost:5173/admin/products"),
      async () => new Response("{}", { status: 503 }),
    );

    expect(login.mode).toBe("login");
    expect(failure.mode).toBe("error");
  });

  it("uses the existing login API, forwards only administrator sessions, and relays its cookie", async () => {
    const form = new FormData();
    form.set("intent", "login");
    form.set("email", "admin@example.com");
    form.set("password", "a-verified-password");
    const response = await submitAdminProductAction(
      formRequest(form),
      async () =>
        new Response(JSON.stringify({ user: { role: "admin" } }), {
          status: 200,
          headers: { "Set-Cookie": "pillow_session=session-token; HttpOnly; Path=/" },
        }),
    );
    expect(response).toBeInstanceOf(Response);
    expect((response as Response).status).toBe(303);
    expect((response as Response).headers.get("Set-Cookie")).toContain(
      "pillow_session=session-token",
    );

    const nonAdmin = await submitAdminProductAction(
      formRequest(form),
      async () =>
        new Response(JSON.stringify({ user: { role: "customer" } }), {
          status: 200,
          headers: { "Set-Cookie": "pillow_session=customer-token" },
        }),
    );
    expect(nonAdmin).toMatchObject({
      intent: "login",
      error: "This account does not have administrator access.",
    });
  });

  it("surfaces API validation errors on create and sends authorized edit updates", async () => {
    const invalid = await submitAdminProductAction(
      formRequest(
        createProductForm({
          price: "15.999",
          currency: "PKR",
        }),
      ),
      async () => {
        throw new Error("Invalid form must not call API");
      },
    );
    expect(invalid).toMatchObject({
      intent: "create",
      error: "Prices must be non-negative amounts with up to two decimal places.",
    });

    const updateRequests: Array<{ url: string; init?: RequestInit }> = [];
    const updateForm = createProductForm({
      intent: "update",
      productId: "507f1f77bcf86cd799439011",
    });
    const update = await submitAdminProductAction(
      formRequest(updateForm, "pillow_session=secure-session"),
      async (input, init) => {
        const url = String(input);
        updateRequests.push({ url, init });
        if (url.endsWith("/api/admin/products/507f1f77bcf86cd799439011")) {
          return new Response(
            JSON.stringify({
              product: {
                id: "507f1f77bcf86cd799439011",
                variants: [],
              },
            }),
            { status: 200 },
          );
        }
        return new Response(JSON.stringify({ product: { variants: [] } }), {
          status: 200,
        });
      },
    );

    expect(update).toBeInstanceOf(Response);
    expect((update as Response).status).toBe(303);
    expect(updateRequests).toHaveLength(2);
    expect(updateRequests[1]?.url).toContain(
      "/api/admin/products/507f1f77bcf86cd799439011",
    );
    expect(new Headers(updateRequests[1]?.init?.headers).get("Cookie")).toBe(
      "pillow_session=secure-session",
    );
    expect(updateRequests[1]?.init?.method).toBe("PATCH");

    const apiError = await submitAdminProductAction(
      formRequest(createProductForm()),
      async () =>
        new Response(
          JSON.stringify({
            error: {
              code: "DUPLICATE_SLUG",
              message: "A product with this slug already exists.",
            },
          }),
          { status: 409 },
        ),
    );
    expect(apiError).toMatchObject({
      intent: "create",
      error: "A product with this slug already exists.",
    });
  });

  it("preserves existing variant identifiers, SKU, and prices while editing options", async () => {
    const form = createProductForm({
      intent: "update",
      productId: "507f1f77bcf86cd799439011",
      sizes: "Queen",
      colours: "Cream, Espresso",
    });
    const savedProduct = {
      id: "507f1f77bcf86cd799439011",
      variants: [
        {
          id: "queen-cream",
          sku: "PIL-Q-C",
          options: [
            { name: "Size", value: "Queen" },
            { name: "Colour", value: "Cream" },
          ],
          price: { amountMinor: 12000, currency: "PKR" },
          salePrice: { amountMinor: 11000, currency: "PKR" },
        },
      ],
    };
    let updatePayload: Record<string, unknown> | undefined;

    await submitAdminProductAction(
      formRequest(form, "pillow_session=secure-session"),
      async (input, init) => {
        const url = String(input);
        if (url.endsWith("/api/admin/products/507f1f77bcf86cd799439011")) {
          if (init?.method === "PATCH") {
            updatePayload = JSON.parse(String(init.body)) as Record<
              string,
              unknown
            >;
            return new Response(JSON.stringify({ product: savedProduct }), {
              status: 200,
            });
          }
          return new Response(JSON.stringify({ product: savedProduct }), {
            status: 200,
          });
        }
        return new Response("{}", { status: 200 });
      },
    );

    const variants = updatePayload?.variants as Array<Record<string, unknown>>;
    expect(variants).toHaveLength(2);
    expect(variants?.[0]).toMatchObject({
      id: "queen-cream",
      sku: "PIL-Q-C",
      price: { amountMinor: 12000, currency: "PKR" },
      salePrice: { amountMinor: 11000, currency: "PKR" },
    });
  });

  it("parses materials, dimensions, and care instructions safely", () => {
    const result = parseAdminProductForm(
      createProductForm({
        materials: "Organic Cotton (100%), Linen (20%)",
        dimensionUnit: "cm",
        dimensionLength: "70",
        dimensionWidth: "50",
        careInstructions: "Machine wash cold\nTumble dry low",
      }),
    );

    expect("error" in result).toBe(false);
    if ("error" in result) return;
    expect(result.product.materials).toEqual([
      { name: "Organic Cotton", compositionPercent: 100 },
      { name: "Linen", compositionPercent: 20 },
    ]);
    expect(result.product.dimensions).toEqual({
      unit: "cm",
      length: 70,
      width: 50,
    });
    expect(result.product.careInstructions).toEqual([
      "Machine wash cold",
      "Tumble dry low",
    ]);
  });

  it("supports deleting (archiving) a product and updating stock safely", async () => {
    const deleteForm = new FormData();
    deleteForm.set("intent", "delete");
    deleteForm.set("productId", "507f1f77bcf86cd799439011");

    let deleteMethod = "";
    const deleteResponse = await submitAdminProductAction(
      formRequest(deleteForm, "pillow_session=secure-session"),
      async (_input, init) => {
        deleteMethod = init?.method ?? "";
        return new Response(JSON.stringify({ product: { status: "archived" } }), {
          status: 200,
        });
      },
    );
    expect(deleteMethod).toBe("DELETE");
    expect(deleteResponse).toBeInstanceOf(Response);
    expect((deleteResponse as Response).headers.get("Location")).toBe(
      "/admin/products?saved=deleted",
    );

    const stockForm = new FormData();
    stockForm.set("intent", "updateStock");
    stockForm.set("productId", "507f1f77bcf86cd799439011");
    stockForm.set("stockQuantity", "12");

    let stockBody = "";
    const stockResponse = await submitAdminProductAction(
      formRequest(stockForm, "pillow_session=secure-session"),
      async (_input, init) => {
        stockBody = String(init?.body ?? "");
        return new Response(JSON.stringify({ product: { stockQuantity: 12 } }), {
          status: 200,
        });
      },
    );
    expect(JSON.parse(stockBody)).toEqual({ stockQuantity: 12 });
    expect((stockResponse as Response).headers.get("Location")).toBe(
      "/admin/products?saved=stock",
    );

    const badStockForm = new FormData();
    badStockForm.set("intent", "updateStock");
    badStockForm.set("productId", "507f1f77bcf86cd799439011");
    badStockForm.set("stockQuantity", "-5");
    const badStockResult = await submitAdminProductAction(
      formRequest(badStockForm, "pillow_session=secure-session"),
      async () => {
        throw new Error("Should not call API");
      },
    );
    expect(badStockResult).toMatchObject({
      intent: "updateStock",
      error: "Stock must be a non-negative whole number.",
    });
  });

  it("accepts https://res.cloudinary.com URLs and rejects unsafe external URLs", () => {
    const validResult = parseAdminProductForm(
      createProductForm({
        images:
          "https://res.cloudinary.com/btdmi2ev/image/upload/v1798143920/pillow-product-shot.jpg | Soft pillow",
      }),
    );
    expect("error" in validResult).toBe(false);
    if (!("error" in validResult)) {
      expect(validResult.product.images).toEqual([
        {
          url: "https://res.cloudinary.com/btdmi2ev/image/upload/v1798143920/pillow-product-shot.jpg",
          altText: "Soft pillow",
        },
      ]);
    }

    const invalidHostResult = parseAdminProductForm(
      createProductForm({
        images: "https://example.com/pillow.jpg | External",
      }),
    );
    expect(invalidHostResult).toMatchObject({
      error:
        "Each image must use /images/... or a valid https://res.cloudinary.com/... URL.",
    });

    const httpCloudinaryResult = parseAdminProductForm(
      createProductForm({
        images:
          "http://res.cloudinary.com/btdmi2ev/image/upload/v1/pillow.jpg",
      }),
    );
    expect(httpCloudinaryResult).toMatchObject({
      error:
        "Each image must use /images/... or a valid https://res.cloudinary.com/... URL.",
    });
  });

  it("uploads product images to Cloudinary when Cloudinary env vars are configured", async () => {
    const prevName = process.env.CLOUDINARY_CLOUD_NAME;
    const prevKey = process.env.CLOUDINARY_API_KEY;
    const prevSecret = process.env.CLOUDINARY_API_SECRET;
    process.env.CLOUDINARY_CLOUD_NAME = "btdmi2ev";
    process.env.CLOUDINARY_API_KEY = "test-key";
    process.env.CLOUDINARY_API_SECRET = "test-secret";

    try {
      const form = createProductForm({ images: "" });
      form.append(
        "imageUpload",
        new File(["fake-webp-data"], "pillow.webp", { type: "image/webp" }),
      );
      form.append("pendingImageAlt", "Cloud pillow");

      let cloudinaryCalled = false;
      let savedBody: Record<string, unknown> | undefined;

      const response = await submitAdminProductAction(
        formRequest(form, "pillow_session=secure-session"),
        async (input, init) => {
          const url = String(input);
          if (
            url === "https://api.cloudinary.com/v1_1/btdmi2ev/image/upload"
          ) {
            cloudinaryCalled = true;
            return new Response(
              JSON.stringify({
                secure_url:
                  "https://res.cloudinary.com/btdmi2ev/image/upload/v1798143920/pillow-test.webp",
              }),
              { status: 200 },
            );
          }
          if (url.endsWith("/api/admin/products")) {
            savedBody = JSON.parse(String(init?.body)) as Record<
              string,
              unknown
            >;
            return new Response(JSON.stringify({ product: { id: "new-id" } }), {
              status: 201,
            });
          }
          return new Response("{}", { status: 200 });
        },
      );

      expect(cloudinaryCalled).toBe(true);
      expect(response).toBeInstanceOf(Response);
      expect(savedBody?.images).toEqual([
        {
          url: "https://res.cloudinary.com/btdmi2ev/image/upload/v1798143920/pillow-test.webp",
          altText: "Cloud pillow",
        },
      ]);
    } finally {
      if (prevName === undefined) delete process.env.CLOUDINARY_CLOUD_NAME;
      else process.env.CLOUDINARY_CLOUD_NAME = prevName;
      if (prevKey === undefined) delete process.env.CLOUDINARY_API_KEY;
      else process.env.CLOUDINARY_API_KEY = prevKey;
      if (prevSecret === undefined) delete process.env.CLOUDINARY_API_SECRET;
      else process.env.CLOUDINARY_API_SECRET = prevSecret;
    }
  });
});
