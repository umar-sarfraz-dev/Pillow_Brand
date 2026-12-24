import { describe, expect, it } from "vitest";
import { loader } from "./admin-index";

describe("admin entry route", () => {
  it("redirects /admin to the authenticated product management route", () => {
    const response = loader();

    expect(response.status).toBe(302);
    expect(response.headers.get("Location")).toBe("/admin/products");
  });
});
