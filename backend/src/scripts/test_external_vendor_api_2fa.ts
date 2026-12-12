import assert from "assert";
import {
  computeExternalApiSignature,
  requireExternalVendor2FA,
} from "../middleware/externalApiAuth";

function runMockRequest(headers: Record<string, string>) {
  let statusCode = 200;
  let body: any = null;
  let nextCalled = false;

  const req: any = {
    method: "GET",
    originalUrl: "/api/external/vendors?tier=CLASS_A",
    header(name: string) {
      return headers[name.toLowerCase()];
    },
  };

  const res: any = {
    status(code: number) {
      statusCode = code;
      return this;
    },
    json(payload: any) {
      body = payload;
      return this;
    },
  };

  requireExternalVendor2FA(req, res, () => {
    nextCalled = true;
  });

  return { statusCode, body, nextCalled };
}

// 1. Fail closed when env vars are not set
delete process.env.EXTERNAL_VENDOR_API_KEY;
delete process.env.EXTERNAL_VENDOR_API_SECRET;
{
  const r = runMockRequest({});
  assert.strictEqual(r.statusCode, 503);
  assert.strictEqual(r.nextCalled, false);
}

// Configure test secrets
const TEST_KEY = "test-vendor-api-key-123";
const TEST_SECRET = "test-vendor-hmac-secret-456";
process.env.EXTERNAL_VENDOR_API_KEY = TEST_KEY;
process.env.EXTERNAL_VENDOR_API_SECRET = TEST_SECRET;

// 2. Reject missing/wrong API key (Factor 1)
{
  const r = runMockRequest({ "x-api-key": "wrong-key" });
  assert.strictEqual(r.statusCode, 401);
  assert.strictEqual(r.nextCalled, false);
}

// 3. Reject valid API key without Factor 2 signature/timestamp
{
  const r = runMockRequest({ "x-api-key": TEST_KEY });
  assert.strictEqual(r.statusCode, 401);
  assert.strictEqual(r.nextCalled, false);
}

// 4. Reject expired timestamp (10 minutes ago)
{
  const expiredTs = String(Date.now() - 10 * 60 * 1000);
  const sig = computeExternalApiSignature(
    TEST_SECRET,
    expiredTs,
    "GET",
    "/api/external/vendors?tier=CLASS_A"
  );
  const r = runMockRequest({
    "x-api-key": TEST_KEY,
    "x-api-timestamp": expiredTs,
    "x-api-signature": sig,
  });
  assert.strictEqual(r.statusCode, 401);
  assert.strictEqual(r.nextCalled, false);
}

// 5. Reject tampered signature
{
  const ts = String(Date.now());
  const r = runMockRequest({
    "x-api-key": TEST_KEY,
    "x-api-timestamp": ts,
    "x-api-signature": "0".repeat(64),
  });
  assert.strictEqual(r.statusCode, 401);
  assert.strictEqual(r.nextCalled, false);
}

// 6. Allow valid Factor 1 + Factor 2
{
  const ts = String(Date.now());
  const sig = computeExternalApiSignature(
    TEST_SECRET,
    ts,
    "GET",
    "/api/external/vendors?tier=CLASS_A"
  );
  const r = runMockRequest({
    "x-api-key": TEST_KEY,
    "x-api-timestamp": ts,
    "x-api-signature": sig,
  });
  assert.strictEqual(r.statusCode, 200);
  assert.strictEqual(r.nextCalled, true);
}

console.log("All external vendor API 2FA tests passed!");
