import assert from "node:assert/strict";
import test from "node:test";
import { buildActiveProductMongoFilter } from "./product-read.ts";

test("active product filters combine OR values within groups and AND across groups", () => {
  const filter = buildActiveProductMongoFilter({
    categories: ["pillows", "bedsheets"],
    colors: ["Almond", "Cashmere"],
    sizes: ["Queen"],
    materials: ["Percale"],
    minPriceMinor: 1200,
    maxPriceMinor: 6000,
    currency: "PKR",
  });

  assert.equal(filter.status, "active");
  assert.deepEqual(filter["category.slug"], {
    $in: ["pillows", "bedsheets"],
  });
  assert.deepEqual(filter["materials.name"], {
    $in: [/^Percale$/i],
  });
  const variants = filter.variants as {
    $elemMatch: { $and: Array<Record<string, unknown>> };
  };
  assert.equal(variants.$elemMatch.$and.length, 2);
  assert.ok(filter.$expr);
});

test("facet filters exclude their own selection while retaining other constraints", () => {
  const filter = buildActiveProductMongoFilter(
    {
      categories: ["pillows"],
      colors: ["Almond"],
      minPriceMinor: 1200,
      currency: "PKR",
    },
    "category",
  );

  assert.equal(filter["category.slug"], undefined);
  assert.ok(filter.variants);
  assert.ok(filter.$expr);
});
