import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HeroScene } from "./HeroScene";

describe("HeroScene", () => {
  it("renders accessible static visuals while the 3D scene is not ready", () => {
    const markup = renderToString(createElement(HeroScene));

    expect(markup).toContain('role="img"');
    expect(markup).toContain("/images/optimized/main-bedroom-hero.webp");
    expect(markup).toContain("/images/optimized/3d-pillow-reference.webp");
    expect(markup).not.toContain("<canvas");
  });
});
