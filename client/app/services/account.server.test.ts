import { describe, expect, it } from "vitest";
import {
  getSafeRedirectPath,
  loadAccountPage,
  submitLoginAction,
  submitSignupAction,
} from "./account.server";

function formRequest(url: string, fields: Record<string, string>) {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) {
    form.set(k, v);
  }
  return new Request(url, { method: "POST", body: form });
}

describe("getSafeRedirectPath", () => {
  it("allows only approved internal paths and blocks open redirects", () => {
    expect(getSafeRedirectPath("/checkout")).toBe("/checkout");
    expect(getSafeRedirectPath("/cart")).toBe("/cart");
    expect(getSafeRedirectPath("/account")).toBe("/account");
    expect(getSafeRedirectPath("/shop")).toBe("/shop");

    expect(getSafeRedirectPath("https://evil.example")).toBe("/account");
    expect(getSafeRedirectPath("//evil.example")).toBe("/account");
    expect(getSafeRedirectPath("/\\evil.example")).toBe("/account");
    expect(getSafeRedirectPath("/admin/products")).toBe("/account");
    expect(getSafeRedirectPath(null)).toBe("/account");
  });
});

describe("submitLoginAction", () => {
  it("calls only /api/auth/login, sets session cookie, and respects safe redirect", async () => {
    const calledUrls: string[] = [];
    const res = await submitLoginAction(
      formRequest("http://localhost:5173/login", {
        email: "buyer@example.com",
        password: "password123",
        redirectTo: "/checkout",
      }),
      async (input) => {
        calledUrls.push(String(input));
        return new Response(
          JSON.stringify({ user: { role: "customer" } }),
          {
            status: 200,
            headers: {
              "Set-Cookie": "pillow_session=abc; Path=/; HttpOnly; SameSite=Lax",
            },
          },
        );
      },
    );

    expect(calledUrls).toHaveLength(1);
    expect(calledUrls[0]).toMatch(/\/api\/auth\/login$/);
    expect(res).toBeInstanceOf(Response);
    expect((res as Response).headers.get("Location")).toBe("/checkout");
    expect((res as Response).headers.get("Set-Cookie")).toContain(
      "pillow_session=abc",
    );
  });

  it("redirects admin logins to /admin/products even if redirectTo is /checkout", async () => {
    const res = await submitLoginAction(
      formRequest("http://localhost:5173/login", {
        email: "admin@example.com",
        password: "adminpassword123",
        redirectTo: "/checkout",
      }),
      async () =>
        new Response(JSON.stringify({ user: { role: "admin" } }), {
          status: 200,
          headers: { "Set-Cookie": "pillow_session=adm; Path=/; HttpOnly" },
        }),
    );

    expect(res).toBeInstanceOf(Response);
    expect((res as Response).headers.get("Location")).toBe("/admin/products");
  });

  it("returns generic error on 401 and clear rate-limit message on 429", async () => {
    const badLogin = await submitLoginAction(
      formRequest("http://localhost:5173/login", {
        email: "buyer@example.com",
        password: "wrongpassword",
      }),
      async () =>
        new Response(
          JSON.stringify({ error: { message: "User not found" } }),
          { status: 401 },
        ),
    );
    expect(badLogin).toEqual({ error: "Email or password is incorrect." });

    const rateLimited = await submitLoginAction(
      formRequest("http://localhost:5173/login", {
        email: "buyer@example.com",
        password: "password123",
      }),
      async () => new Response("{}", { status: 429 }),
    );
    expect(rateLimited).toEqual({
      error: "Too many login attempts. Please wait a minute and try again.",
    });
  });
});

describe("submitSignupAction", () => {
  it("rejects mismatched confirmPassword server-side without calling API", async () => {
    let called = false;
    const res = await submitSignupAction(
      formRequest("http://localhost:5173/signup", {
        name: "Ayesha Khan",
        email: "ayesha@example.com",
        password: "password123",
        confirmPassword: "differentpassword",
      }),
      async () => {
        called = true;
        return new Response("{}", { status: 201 });
      },
    );

    expect(called).toBe(false);
    expect(res).toEqual({
      error: "Password and confirm password do not match.",
    });
  });

  it("calls only /api/auth/register, sets session cookie, and redirects", async () => {
    const calledUrls: string[] = [];
    const res = await submitSignupAction(
      formRequest("http://localhost:5173/signup", {
        name: "Ayesha Khan",
        email: "ayesha@example.com",
        password: "password123",
        confirmPassword: "password123",
        redirectTo: "/checkout",
      }),
      async (input) => {
        calledUrls.push(String(input));
        return new Response(
          JSON.stringify({ user: { id: "u1", role: "customer" } }),
          {
            status: 201,
            headers: {
              "Set-Cookie":
                "pillow_session=newuser; Path=/; HttpOnly; SameSite=Lax",
            },
          },
        );
      },
    );

    expect(calledUrls).toHaveLength(1);
    expect(calledUrls[0]).toMatch(/\/api\/auth\/register$/);
    expect(res).toBeInstanceOf(Response);
    expect((res as Response).headers.get("Location")).toBe("/checkout");
    expect((res as Response).headers.get("Set-Cookie")).toContain(
      "pillow_session=newuser",
    );
  });

  it("returns clear message on 429 during signup", async () => {
    const res = await submitSignupAction(
      formRequest("http://localhost:5173/signup", {
        name: "Ayesha Khan",
        email: "ayesha@example.com",
        password: "password123",
        confirmPassword: "password123",
      }),
      async () => new Response("{}", { status: 429 }),
    );
    expect(res).toEqual({
      error: "Too many signup attempts. Please wait a minute and try again.",
    });
  });
});

describe("loadAccountPage", () => {
  it("redirects unauthenticated visitors to /login", async () => {
    await expect(
      loadAccountPage(new Request("http://localhost:5173/account")),
    ).rejects.toSatisfy((error: unknown) => {
      return (
        error instanceof Response &&
        error.status === 302 &&
        error.headers.get("Location") === "/login"
      );
    });
  });
});
