// node --test (npm test). Social icons link straight to the address each
// network's app owns, so a tap on a phone opens the app.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { ownAddress, socialHref } from "./socialLinks.ts";

describe("socialHref", () => {
  test("a bare handle gets the network's own address", () => {
    assert.equal(socialHref("instagram", "@sdemian"), "https://www.instagram.com/sdemian");
    assert.equal(socialHref("linkedin", "sdemian"), "https://www.linkedin.com/in/sdemian");
    assert.equal(socialHref("facebook", "sdemian"), "https://www.facebook.com/sdemian");
    assert.equal(socialHref("youtube", "@sdemian"), "https://www.youtube.com/@sdemian");
    assert.equal(socialHref("tiktok", "sdemian"), "https://www.tiktok.com/@sdemian");
    assert.equal(socialHref("threads", "sdemian"), "https://www.threads.com/@sdemian");
    assert.equal(socialHref("x", "@sdemian"), "https://x.com/sdemian");
    assert.equal(socialHref("telegram", "sdemian"), "https://t.me/sdemian");
  });

  test("a pasted link moves to the address the app owns, keeping its path and query", () => {
    assert.equal(socialHref("linkedin", "https://linkedin.com/in/sdemian/"), "https://www.linkedin.com/in/sdemian/");
    assert.equal(socialHref("facebook", "http://m.facebook.com/profile.php?id=42"), "https://www.facebook.com/profile.php?id=42");
    assert.equal(socialHref("x", "https://twitter.com/sdemian"), "https://x.com/sdemian");
    assert.equal(socialHref("threads", "https://www.threads.net/@sdemian"), "https://www.threads.com/@sdemian");
    assert.equal(socialHref("youtube", "https://m.youtube.com/@sdemian?sub=1"), "https://www.youtube.com/@sdemian?sub=1");
    assert.equal(socialHref("instagram", "HTTPS://Instagram.com/sdemian"), "https://www.instagram.com/sdemian");
  });

  test("other links, email and the empty value stay as they were", () => {
    assert.equal(socialHref("mastodon", "https://mastodon.social/@sdemian"), "https://mastodon.social/@sdemian");
    assert.equal(socialHref("website", "example.com"), "https://example.com");
    assert.equal(socialHref("website", "https://example.com/linkedin.com"), "https://example.com/linkedin.com");
    assert.equal(socialHref("email", "me@example.com"), "mailto:me@example.com");
    assert.equal(socialHref("email", "mailto:me@example.com"), "mailto:me@example.com");
    assert.equal(socialHref("instagram", "  "), "#");
  });
});

test("ownAddress leaves what it can't read", () => {
  assert.equal(ownAddress("not a url"), "not a url");
  assert.equal(ownAddress("ftp://linkedin.com/x"), "ftp://linkedin.com/x");
  assert.equal(ownAddress("https://youtu.be/abc"), "https://youtu.be/abc");
});
