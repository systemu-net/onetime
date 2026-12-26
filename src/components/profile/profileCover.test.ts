import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parse } from "postcss";

const css = parse(readFileSync(new URL("./profile.css", import.meta.url), "utf8"));

test("gallery covers reserve responsive space even without a photo or owner controls", () => {
  const frame = ".tlp-profile--gallery .tlp-banner";
  const sizes: string[] = [];
  css.walkRules((rule) => {
    if (rule.selector === frame) {
      rule.walkDecls(/^(min-)?height$/, ({ value }) => {
        sizes.push(value);
      });
    }
    // The wash is the cover for visitors, preview and owners without uploads.
    if (rule.selector.includes(".tlp-banner--wash")) {
      rule.walkDecls(/^(display|visibility|(min-|max-)?height)$/, (decl) => {
        assert.doesNotMatch(decl.value, /^(none|hidden|0(px|%)?)$/, rule.selector);
      });
    }
  });
  assert.ok(sizes.some((size) => /^clamp\([1-9]\d*px,/.test(size) && size.includes("cqi")), "Expected a positive, container-responsive gallery cover height");
});

test("the gallery header and highlights use the full Posts column", () => {
  css.walkRules((rule) => {
    if ([".tlp-profile--gallery .tlp-hero", ".tlp-profile--gallery .tlp-highlights-band"].includes(rule.selector)) {
      rule.walkDecls(/^(max-)?width$/, (decl) => assert.equal(decl.value, "100%"));
    }
  });
});
