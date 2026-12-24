import assert from "node:assert/strict";
import test from "node:test";
import {
  buildBusinessPublicUrl,
  generateBrandedBusinessQrSvg,
  LOJALA_QR_INDIGO,
} from "../../businessQr.ts";

test("generateBrandedBusinessQrSvg creates deep-indigo vector SVG with circular finders and imagotipo", () => {
  const svg = generateBrandedBusinessQrSvg({
    url: "https://lojala.app/cafe-luna",
  });

  assert.ok(svg.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
  assert.ok(svg.includes(LOJALA_QR_INDIGO));
  assert.ok(svg.includes("/brand/lojala-imagotipo.svg"));
  assert.ok(svg.includes("<circle "));
  assert.ok(svg.includes("<rect "));
});

test("buildBusinessPublicUrl builds clean slug URL without trailing slash issues", () => {
  assert.equal(
    buildBusinessPublicUrl("cafe-luna", "https://lojala.app/"),
    "https://lojala.app/cafe-luna"
  );
});
