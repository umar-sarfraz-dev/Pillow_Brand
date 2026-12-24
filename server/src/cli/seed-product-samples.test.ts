import assert from "node:assert/strict";
import test from "node:test";
import { isLocalPillowMongoUri } from "./local-pillow-mongo.ts";

test("sample seed accepts only the configured local pillow database", () => {
  assert.equal(
    isLocalPillowMongoUri("mongodb://127.0.0.1:27017/pillow"),
    true,
  );
  assert.equal(
    isLocalPillowMongoUri("mongodb://127.0.0.1:27017/other"),
    false,
  );
  assert.equal(
    isLocalPillowMongoUri("mongodb://remote-host:27017/pillow"),
    false,
  );
});
