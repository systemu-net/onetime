// node --test (npm test). Which server a production build talks to.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { PRODUCTION_ORIGIN, productionApiOrigin } from "./apiOrigin.ts";

function servedFrom(url: string) {
  const { hostname, origin } = new URL(url);
  return { hostname, origin };
}

describe("productionApiOrigin", () => {
  test("the real site, its subdomains and pages on their own domains call thin.ly", () => {
    for (const url of [
      "https://thin.ly/links",
      "https://www.thin.ly/",
      "https://maria.thin.ly/",
      "https://links.example.com/@maria",
      "http://thinly-env.eba-abc123.us-east-1.elasticbeanstalk.com/",
    ]) {
      assert.equal(productionApiOrigin(servedFrom(url)), PRODUCTION_ORIGIN, url);
    }
  });

  test("a developer's Rails is called on the address that served the page", () => {
    for (const [url, origin] of [
      ["https://thinly.ngrok.app/links", "https://thinly.ngrok.app"],
      ["https://a1b2c3.ngrok-free.app/", "https://a1b2c3.ngrok-free.app"],
      ["http://localhost:3000/@maria", "http://localhost:3000"],
      ["http://127.0.0.1:3055/", "http://127.0.0.1:3055"],
      ["http://[::1]:3000/", "http://[::1]:3000"],
      ["http://app.localhost:3000/", "http://app.localhost:3000"],
      ["http://thinly.test/", "http://thinly.test"],
    ]) {
      assert.equal(productionApiOrigin(servedFrom(url)), origin, url);
    }
  });

  test("addresses that only look like a developer's call thin.ly", () => {
    for (const url of [
      "https://localhost.example.com/",
      "https://ngrok.app.example.com/",
      "https://evil-ngrok.app/",
      "https://test.example.com/",
    ]) {
      assert.equal(productionApiOrigin(servedFrom(url)), PRODUCTION_ORIGIN, url);
    }
  });

  test("with no page to go by, it's thin.ly", () => {
    assert.equal(productionApiOrigin(), PRODUCTION_ORIGIN);
  });
});
