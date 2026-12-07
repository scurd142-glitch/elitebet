import { strict as assert } from "node:assert";
import crypto from "node:crypto";
import test from "node:test";

process.env.DATABASE_URL = "postgresql://test:test@localhost:5432/test";
process.env.JWT_SECRET = "test-secret";
process.env.NORVION_SIGNING_KEY = "test-signing-key";

const norvionServicePromise = import("./norvion.service");

test("normalizeKenyanPhone returns international Kenyan mobile numbers", async () => {
  const { normalizeKenyanPhone } = await norvionServicePromise;
  assert.equal(normalizeKenyanPhone("0712 345 678"), "254712345678");
  assert.equal(normalizeKenyanPhone("0112-345-678"), "254112345678");
  assert.equal(normalizeKenyanPhone("254712345678"), "254712345678");
  assert.equal(normalizeKenyanPhone("+254 112 345 678"), "254112345678");
  assert.equal(normalizeKenyanPhone("0612345678"), null);
});

test("verifyNorvionWebhook checks raw-body signature and timestamp age", async () => {
  const { verifyNorvionWebhook } = await norvionServicePromise;
  const signingKey = process.env.NORVION_SIGNING_KEY!;
  const rawBody = Buffer.from('{"event":"wallet.test"}');
  const timestamp = String(Math.floor(Date.now() / 1000));
  const sign = (time: string, body: Buffer) =>
    `sha256=${crypto
      .createHmac("sha256", signingKey)
      .update(`${time}.`)
      .update(body)
      .digest("hex")}`;

  assert.equal(verifyNorvionWebhook(rawBody, timestamp, sign(timestamp, rawBody)), true);
  assert.equal(
    verifyNorvionWebhook(rawBody, timestamp, sign(timestamp, Buffer.from("tampered"))),
    false
  );

  const expiredTimestamp = String(Number(timestamp) - 301);
  assert.equal(
    verifyNorvionWebhook(rawBody, expiredTimestamp, sign(expiredTimestamp, rawBody)),
    false
  );
});
