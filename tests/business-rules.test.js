const test = require("node:test");
const assert = require("node:assert/strict");
const { createCustomerService } = require("../src/customer-service");
const { createDoNotCallService } = require("../src/do-not-call-service");
const { checkCallAllowed } = require("../src/call-eligibility");
const os = require("os");
const path = require("path");
const fs = require("fs");

function checkOutcome(body) {
  const outcomes = [
    "INTERESTED",
    "NOT_NOW",
    "NOT_INTERESTED",
    "DO_NOT_CALL",
    "CALLBACK",
    "NO_ANSWER",
    "WRONG_NUMBER",
  ];

  if (!body.customer_id) return "missing_customer";
  if (!body.product_offered) return "missing_product";
  if (!outcomes.includes(body.outcome)) return "invalid_outcome";
  if (body.outcome === "CALLBACK" && !body.callback_time) {
    return "missing_callback_time";
  }

  return "valid";
}

test("อนุญาตโทรเมื่อลูกค้า ALLOWED และไม่มีสินค้า", () => {
  assert.equal(checkCallAllowed("ALLOWED", false), true);
});

test("อนุญาตโทรเมื่อลูกค้า UNKNOWN และไม่มีสินค้า", () => {
  assert.equal(checkCallAllowed("UNKNOWN", false), true);
});

test("ปฏิเสธลูกค้า DO_NOT_CALL", () => {
  assert.equal(checkCallAllowed("DO_NOT_CALL", false), false);
});

test("ปฏิเสธลูกค้าที่มีสินค้าอยู่แล้ว", () => {
  assert.equal(checkCallAllowed("ALLOWED", true), false);
});

test("ปฏิเสธ Consent ที่ไม่รู้จัก", () => {
  assert.equal(checkCallAllowed("OTHER", false), false);
});

test("ยอมรับ Outcome ที่ถูกต้อง", () => {
  assert.equal(
    checkOutcome({
      customer_id: "C001",
      product_offered: "OCPS427-D1",
      outcome: "INTERESTED",
    }),
    "valid",
  );
});

test("ปฏิเสธ Outcome ที่ไม่รู้จัก", () => {
  assert.equal(
    checkOutcome({
      customer_id: "C001",
      product_offered: "OCPS427-D1",
      outcome: "INVALID",
    }),
    "invalid_outcome",
  );
});

test("ปฏิเสธ CALLBACK ที่ไม่มีเวลา", () => {
  assert.equal(
    checkOutcome({
      customer_id: "C001",
      product_offered: "OCPS427-D1",
      outcome: "CALLBACK",
    }),
    "missing_callback_time",
  );
});

test("ยอมรับ CALLBACK ที่มีเวลา", () => {
  assert.equal(
    checkOutcome({
      customer_id: "C001",
      product_offered: "OCPS427-D1",
      outcome: "CALLBACK",
      callback_time: "2026-12-30 10:00",
    }),
    "valid",
  );
});

const { checkConsent } = require("../src/guard/consent-guard");
const { CONSENT_ENUM } = require("../src/enum/consent.enum");

test("Consent YES ต้องเป็น ALLOWED", () => {
  assert.equal(checkConsent({ call_consent: "yes" }), CONSENT_ENUM.ALLOWED);
});

test("Consent NO ต้องเป็น NOT_ALLOWED", () => {
  assert.equal(checkConsent({ call_consent: "no" }), CONSENT_ENUM.NOT_ALLOWED);
});

test("Consent UNKNOWN ต้องเป็น UNKNOWN", () => {
  assert.equal(checkConsent({ call_consent: "unknown" }), CONSENT_ENUM.UNKNOWN);
});

test("รองรับ Consent ตัวพิมพ์ใหญ่และช่องว่าง", () => {
  assert.equal(checkConsent({ call_consent: "  YES  " }), CONSENT_ENUM.ALLOWED);
});

test("Consent ที่ไม่รู้จักต้องคืนค่า null", () => {
  assert.equal(checkConsent({ call_consent: "maybe" }), null);
});

test("ไม่มีข้อมูล Consent ต้องคืนค่า null", () => {
  assert.equal(checkConsent({}), null);
});

const { checkHaveProduct } = require("../src/guard/product-guard");

test("ตรวจพบเมื่อลูกค้ามีสินค้า OCPS427-D1 อยู่แล้ว", () => {
  assert.equal(checkHaveProduct({ last_product_code: "OCPS427-D1" }), true);
});

test("ไม่ถือว่ามีสินค้าเมื่อเป็นรหัสสินค้าอื่น", () => {
  assert.equal(checkHaveProduct({ last_product_code: "OTHER-PRODUCT" }), false);
});

test("รองรับรหัสสินค้าที่เป็นตัวพิมพ์เล็ก", () => {
  assert.equal(checkHaveProduct({ last_product_code: "ocps427-d1" }), true);
});

test("รองรับช่องว่างก่อนและหลังรหัสสินค้า", () => {
  assert.equal(checkHaveProduct({ last_product_code: "  OCPS427-D1  " }), true);
});

test("ไม่มีข้อมูลรหัสสินค้าต้องคืนค่า false", () => {
  assert.equal(checkHaveProduct({}), false);
});

function withTempDncService(callback) {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "osuka-dnc-test-"));

  try {
    const filePath = path.join(tempDir, "do-not-call.json");
    const service = createDoNotCallService(filePath);

    callback(service, filePath);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

test("DNC: บันทึก Customer ID ได้สำเร็จ", () => {
  withTempDncService((service) => {
    assert.equal(service.addToDoNotCall("C001"), true);
    assert.equal(service.isDoNotCall("C001"), true);
  });
});

test("DNC: ลูกค้าที่ไม่อยู่ในรายการต้องคืนค่า false", () => {
  withTempDncService((service) => {
    assert.equal(service.isDoNotCall("C999"), false);
  });
});

test("DNC: ไม่บันทึก Customer ID ซ้ำ", () => {
  withTempDncService((service, filePath) => {
    service.addToDoNotCall("C001");
    service.addToDoNotCall("C001");

    const records = JSON.parse(fs.readFileSync(filePath, "utf8"));

    assert.deepEqual(records, ["C001"]);
  });
});

test("DNC: บันทึกลูกค้าหลายรายได้", () => {
  withTempDncService((service, filePath) => {
    service.addToDoNotCall("C001");
    service.addToDoNotCall("C002");

    const records = JSON.parse(fs.readFileSync(filePath, "utf8"));

    assert.deepEqual(records, ["C001", "C002"]);
  });
});

const {
  validateCallAnalysis,
  validateLiveIntent,
} = require("../src/services/gemini-service");

test("Gemini: ยอมรับ Outcome ทั้ง 7 สถานะ", () => {
  const outcomes = [
    "INTERESTED",
    "NOT_NOW",
    "NOT_INTERESTED",
    "DO_NOT_CALL",
    "CALLBACK",
    "NO_ANSWER",
    "WRONG_NUMBER",
  ];

  for (const outcome of outcomes) {
    assert.equal(
      validateCallAnalysis({
        outcome,
        notes: "ผลการสนทนา",
        callback_time: null,
      }),
      true,
      `Outcome ${outcome} ต้องผ่าน`,
    );
  }
});

test("Gemini: ปฏิเสธ Outcome ที่ไม่รู้จัก", () => {
  assert.equal(
    validateCallAnalysis({
      outcome: "UNKNOWN",
      notes: "ผลการสนทนา",
      callback_time: null,
    }),
    false,
  );
});

test("Gemini: ปฏิเสธ Notes ที่เกิน 300 ตัวอักษร", () => {
  assert.equal(
    validateCallAnalysis({
      outcome: "INTERESTED",
      notes: "ก".repeat(301),
      callback_time: null,
    }),
    false,
  );
});

test("Gemini: CALLBACK สามารถมีวันเวลานัดหมาย", () => {
  assert.equal(
    validateCallAnalysis({
      outcome: "CALLBACK",
      notes: "ลูกค้าขอให้โทรกลับ",
      callback_time: "2026-12-30 10:00",
    }),
    true,
  );
});

test("Gemini: ปฏิเสธวันเวลาที่ไม่มีรูปแบบถูกต้อง", () => {
  assert.equal(
    validateCallAnalysis({
      outcome: "CALLBACK",
      notes: "ลูกค้าขอให้โทรกลับ",
      callback_time: "พรุ่งนี้เช้า",
    }),
    false,
  );
});

test("Gemini: Outcome ที่ไม่ใช่ CALLBACK ต้องไม่มี callback_time", () => {
  assert.equal(
    validateCallAnalysis({
      outcome: "INTERESTED",
      notes: "ลูกค้าสนใจ",
      callback_time: "2026-12-30 10:00",
    }),
    false,
  );
});

test("Gemini Live: ยอมรับ CONTINUE", () => {
  assert.equal(
    validateLiveIntent({
      action: "CONTINUE",
      outcome: null,
    }),
    true,
  );
});

test("Gemini Live: ยอมรับ HANGUP พร้อม DO_NOT_CALL", () => {
  assert.equal(
    validateLiveIntent({
      action: "HANGUP",
      outcome: "DO_NOT_CALL",
    }),
    true,
  );
});

test("Gemini Live: ปฏิเสธ HANGUP ที่ไม่มี Outcome", () => {
  assert.equal(
    validateLiveIntent({
      action: "HANGUP",
      outcome: null,
    }),
    false,
  );
});

test("Gemini Live: ปฏิเสธ CONTINUE ที่มี Outcome", () => {
  assert.equal(
    validateLiveIntent({
      action: "CONTINUE",
      outcome: "NOT_NOW",
    }),
    false,
  );
});

test("Gemini Live: ปฏิเสธ Action ที่ไม่รู้จัก", () => {
  assert.equal(
    validateLiveIntent({
      action: "UNKNOWN",
      outcome: null,
    }),
    false,
  );
});

const { loadProductContext } = require("../src/product-context");

test("Product Knowledge: โหลดข้อมูลสินค้าได้", () => {
  const context = loadProductContext();

  assert.equal(typeof context.productContext, "string");
  assert.ok(context.productContext.length > 0);
});

test("Product Knowledge: โหลดข้อมูลราคาได้", () => {
  const context = loadProductContext();

  assert.equal(typeof context.priceContext, "string");
  assert.ok(context.priceContext.length > 0);
});

test("Product Knowledge: เอกสารมีรหัสสินค้าที่ถูกต้อง", () => {
  const context = loadProductContext();

  assert.match(context.productContext, /OCPS427-D1/);
});

test("Product Knowledge: เอกสารระบุสเปก 20V และ 6 นิ้ว", () => {
  const context = loadProductContext();

  assert.match(context.productContext, /20V/i);
  assert.match(context.productContext, /6["″]/);
});

test("Product Knowledge: ไฟล์ราคามีราคาชุดสินค้า 3,070 บาท", () => {
  const context = loadProductContext();

  assert.match(context.priceContext, /OCPS427-D1/);
  assert.match(context.priceContext, /3070/);
});

test("Product Knowledge: ไฟล์ราคามีราคาแบตเตอรี่เสริม 1,160 บาท", () => {
  const context = loadProductContext();

  assert.match(context.priceContext, /OCB-204/);
  assert.match(context.priceContext, /1160/);
});

const { loadCustomers } = require("../src/customer-loader");

test("Customer Loader: โหลดข้อมูลลูกค้าจาก CSV ได้", () => {
  const customers = loadCustomers();

  assert.ok(Array.isArray(customers));
  assert.ok(customers.length > 0);
});

test("Customer Loader: ข้อมูลลูกค้ามี customer_id", () => {
  const customers = loadCustomers();

  assert.ok(customers.every((customer) => customer.customer_id));
});

test("Customer Loader: ไม่มี customer_id ซ้ำ", () => {
  const customers = loadCustomers();

  const ids = customers.map((customer) => customer.customer_id);

  assert.equal(new Set(ids).size, ids.length);
});

test("Customer Loader: ข้อมูลลูกค้ามี consent และข้อมูลสินค้า", () => {
  const customers = loadCustomers();

  assert.ok(
    customers.every(
      (customer) =>
        customer.call_consent !== undefined &&
        customer.last_product_code !== undefined,
    ),
  );
});

const { getCustomerById } = require("../src/customer-service");

test("Customer Service: ค้นหาลูกค้าด้วย customer_id ได้", () => {
  const result = getCustomerById("C001");

  assert.equal(result.customer.customer_id, "C001");
});

test("Customer Service: คืนค่า Consent ของลูกค้า", () => {
  const result = getCustomerById("C001");

  assert.ok(Object.values(CONSENT_ENUM).includes(result.consent));
});

test("Customer Service: คืนค่า haveProduct เป็น Boolean", () => {
  const result = getCustomerById("C001");

  assert.equal(typeof result.haveProduct, "boolean");
});

test("Customer Service: ลูกค้าที่ไม่มีในระบบต้องแจ้ง Error", () => {
  assert.throws(
    () => getCustomerById("INVALID_CUSTOMER_ID"),
    /Customer not found/,
  );
});

test("Customer Service: ลูกค้าที่อยู่ใน Do Not Call ต้องถูกระบุสถานะ", () => {
  const tempDir = fs.mkdtempSync(
    path.join(os.tmpdir(), "osuka-customer-test-"),
  );

  try {
    const dncFile = path.join(tempDir, "do-not-call.json");
    const dncService = createDoNotCallService(dncFile);

    dncService.addToDoNotCall("C001");

    const customerService = createCustomerService({
      isDoNotCall: dncService.isDoNotCall,
    });

    const result = customerService.getCustomerById("C001");

    assert.equal(result.consent, CONSENT_ENUM.DO_NOT_CALL);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
