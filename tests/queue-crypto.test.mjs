import test from "node:test";
import assert from "node:assert/strict";

import { decryptQueueValue, encryptQueueValue } from "../src/index.ts";

test("encrypted provider commands round-trip with a dedicated queue secret", async () => {
  const env = { AI_QUEUE_ENCRYPTION_SECRET: "dedicated-test-secret" };
  const encrypted = await encryptQueueValue(env, "provider-api-key", "ai_provider_save:cmd-1");
  assert.notEqual(encrypted, "provider-api-key");
  assert.equal(
    await decryptQueueValue(env, encrypted, "ai_provider_save:cmd-1"),
    "provider-api-key"
  );
});

test("enrollment secret safely derives the queue key when no dedicated secret is set", async () => {
  const env = { ENROLLMENT_SECRET: "enrollment-test-secret" };
  const encrypted = await encryptQueueValue(env, "{\"api_key\":\"private\"}", "ai_provider_validate:cmd-2");
  assert.equal(
    await decryptQueueValue(env, encrypted, "ai_provider_validate:cmd-2"),
    "{\"api_key\":\"private\"}"
  );
});

test("encrypted command payload is bound to its command identity", async () => {
  const env = { AI_QUEUE_ENCRYPTION_SECRET: "dedicated-test-secret" };
  const encrypted = await encryptQueueValue(env, "secret", "ai_provider_save:cmd-3");
  await assert.rejects(
    decryptQueueValue(env, encrypted, "ai_provider_save:another-command")
  );
});

test("queue encryption fails closed without either configured secret", async () => {
  await assert.rejects(
    encryptQueueValue({}, "secret", "ai_provider_save:cmd-4"),
    /Queue encryption secret missing/
  );
});
