import assert from "assert";
import { requireExternalVendorSecret } from "../middleware/externalApiAuth";

function runMockRequest(headers: Record<string, string>) {
  let statusCode = 200;
  let body: any = null;
  let nextCalled = false;

  const req: any = {
    method: "GET",
    originalUrl: "/api/external/vendors",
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

  requireExternalVendorSecret(req, res, () => {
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

const TEST_KEY = "test-vendor-api-key-123";
const TEST_SECRET = "test-vendor-secret-456";
process.env.EXTERNAL_VENDOR_API_KEY = TEST_KEY;
process.env.EXTERNAL_VENDOR_API_SECRET = TEST_SECRET;

// 2. Reject missing secret
{
  const r = runMockRequest({});
  assert.strictEqual(r.statusCode, 401);
  assert.strictEqual(r.nextCalled, false);
}

// 3. Reject wrong secret
{
  const r = runMockRequest({ "x-api-key": "wrong-secret" });
  assert.strictEqual(r.statusCode, 401);
  assert.strictEqual(r.nextCalled, false);
}

// 4. Allow x-api-key matching EXTERNAL_VENDOR_API_KEY
{
  const r = runMockRequest({ "x-api-key": TEST_KEY });
  assert.strictEqual(r.statusCode, 200);
  assert.strictEqual(r.nextCalled, true);
}

// 5. Allow x-api-secret matching EXTERNAL_VENDOR_API_SECRET
{
  const r = runMockRequest({ "x-api-secret": TEST_SECRET });
  assert.strictEqual(r.statusCode, 200);
  assert.strictEqual(r.nextCalled, true);
}

// 6. Allow Authorization: Bearer <secret>
{
  const r = runMockRequest({ authorization: `Bearer ${TEST_SECRET}` });
  assert.strictEqual(r.statusCode, 200);
  assert.strictEqual(r.nextCalled, true);
}

console.log("All external vendor API single-secret tests passed!");
