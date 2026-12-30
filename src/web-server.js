require("dotenv").config();

const express = require("express");
const path = require("path");

const { loadCustomers } = require("./customer-loader");
const { getCustomerById } = require("./customer-service");
const { addToDoNotCall } = require("./do-not-call-service");
const { loadProductContext } = require("./product-context");
const { saveCallOutcome } = require("./crm-service");
const { analyzeCall, analyzeLiveIntent } = require("./services/gemini-service");
const { checkCallAllowed } = require("./call-eligibility");

const app = express();
const PORT = process.env.PORT || 3000;
const liveCallStates = new Map();

app.use(express.json({ limit: "1mb" }));

function verifyApiSecret(req, res, next) {
  const apiSecret = req.headers["x-api-secret"];

  if (apiSecret !== process.env.API_SECRET) {
    return res.status(401).json({
      success: false,
      message: "Unauthorized",
    });
  }

  next();
}

// Serve frontend files
app.use(express.static(path.join(__dirname, "../public")));

// Provide Vapi public configuration
app.get("/api/config", (req, res) => {
  const publicKey = process.env.VAPI_PUBLIC_API_KEY;
  const assistantId = process.env.VAPI_ASSISTANT_ID;

  if (!publicKey || !assistantId) {
    return res.status(500).json({
      error: "Missing Vapi configuration",
    });
  }

  res.json({
    publicKey,
    assistantId,
  });
});

// Get customers for demo
app.get("/api/customers", (req, res) => {
  try {
    const customers = loadCustomers();

    const result = customers.map((customer) => {
      const access = getCustomerById(customer.customer_id);
      const consent = access.consent ?? null;
      const haveProduct = access.haveProduct ?? null;
      const callAllowed = checkCallAllowed(consent, haveProduct);

      return {
        customerId: customer.customer_id,
        firstName: customer.first_name_th,
        trade: customer.trade,
        consent,
        haveProduct,
        callAllowed,
      };
    });

    res.json(result);
  } catch (error) {
    console.error("Load Customers Error:", error.message);

    res.status(500).json({
      error: "ไม่สามารถโหลดข้อมูลลูกค้าได้",
    });
  }
});

// Check permission before call
app.post("/api/calls/authorize", (req, res) => {
  try {
    const { customerId } = req.body;

    const access = getCustomerById(customerId);
    const consent = access.consent ?? null;
    const haveProduct = access.haveProduct ?? null;
    const callAllowed = checkCallAllowed(consent, haveProduct);

    if (!callAllowed) {
      return res.status(403).json({
        callAllowed: callAllowed,
        message: "ลูกค้ารายนี้ไม่ผ่านเงื่อนไขการโทร",
      });
    }

    const { productContext, priceContext } = loadProductContext();

    return res.json({
      callAllowed: callAllowed,
      customer: {
        customerId: access.customer.customer_id,
        firstName: access.customer.first_name_th,
        trade: access.customer.trade,
        consent,
        haveProduct,
      },
      productContext,
      priceContext,
    });
  } catch (error) {
    console.error("Call Authorization Error:", error.message);

    return res.status(500).json({
      message: "ไม่สามารถตรวจสอบสิทธิ์การโทรได้",
    });
  }
});

// Save do not call
app.post("/api/do-not-call", verifyApiSecret, (req, res) => {
  try {
    const { customerId } = req.body;

    addToDoNotCall(customerId);

    return res.json({
      message: "บันทึก DO NOT CALL สำเร็จ",
      customerId,
    });
  } catch (error) {
    console.error("DO NOT CALL Error:", error.message);

    return res.status(500).json({
      message: "ไม่สามารถบันทึก DO NOT CALL ได้",
    });
  }
});

// Call Mock CMS
app.post("/api/calls/outcome", async (req, res) => {
  try {
    const result = await saveCallOutcome(req.body);

    return res.status(201).json({
      crm: result,
    });
  } catch (error) {
    console.error("Save Call Outcome Error:", error.message);

    return res.status(500).json({
      message: error.message,
    });
  }
});

// Recieve webhook from Vapi
app.post("/api/vapi/webhook", async (req, res) => {
  console.log("===== start webhook =====");

  const body = req.body ?? {};

  // รองรับรูปแบบ Webhook ที่ Vapi ส่งมา
  const payload = body.message ?? body.payload ?? body;

  if (!payload || typeof payload !== "object") {
    console.error("Invalid webhook body");
    return res.sendStatus(400);
  }

  console.log("payload.type =", payload.type);

  res.sendStatus(200);

  if (payload.type !== "end-of-call-report") {
    return;
  }

  let customerId = null;

  try {
    customerId = payload?.artifact?.variableValues?.customer_id;

    const transcript = payload?.artifact?.transcript ?? "";

    if (!customerId) {
      console.error("CRM skipped: Missing customer ID");
      return;
    }

    const analysis = await analyzeCall(transcript);

    const liveState = liveCallStates.get(customerId);

    if (liveState?.outcome) {
      analysis.outcome = liveState.outcome;
    }

    if (analysis.outcome === "CALLBACK" && !analysis.callback_time) {
      console.log(
        "CRM skipped: Customer requested callback but did not specify date/time",
      );
      return;
    }

    console.log("saveCallOutcome with outcome = " + analysis.outcome);
    const result = await saveCallOutcome({
      customer_id: customerId,
      outcome: analysis.outcome,
      product_offered: "OCPS427-D1",
      notes: analysis.notes,
      ...(analysis.outcome === "INTERESTED" ? { quoted_price_thb: 3070 } : {}),
      ...(analysis.outcome === "CALLBACK"
        ? { callback_time: analysis.callback_time }
        : {}),
    });

    console.log("CRM saved:", result);
  } catch (error) {
    console.error("Webhook processing failed:", error.message);
  } finally {
    if (customerId) {
      liveCallStates.delete(customerId);
    }
  }
});

// Load Content for Vapi
app.post("/api/assistant-config", async (req, res) => {
  try {
    const { customerName, customerConsent, productContext, priceContext } =
      req.body;

    const { buildPrompt } = require("./vapi-prompt-config");

    const config = buildPrompt({
      customerName,
      customerConsent,
      productContext,
      priceContext,
    });

    return res.json(config);
  } catch (error) {
    console.error("Assistant config error:", error.message);
    return res.status(500).json({
      error: "ไม่สามารถสร้าง Assistant Config ได้",
    });
  }
});

// Analyze transcript
app.post("/api/analyze-transcript", async (req, res) => {
  try {
    const { customerId, role, transcript } = req.body;

    if (!customerId || !transcript || !["user", "assistant"].includes(role)) {
      return res.json({ action: "continue" });
    }

    const state = liveCallStates.get(customerId);

    if (!state) {
      return res.json({ action: "continue" });
    }

    state.transcript.push(
      `${role === "user" ? "ลูกค้า" : "AI"}: ${transcript}`,
    );

    // หาก Gemini ตัดสินใจจบสายแล้ว
    // รอให้ AI พูดคำอำลาก่อนส่งคำสั่งวางสาย
    if (state.pendingHangup && role === "assistant") {
      const farewellPatterns = [
        /สวัสดีค่ะ/,
        /ขอบคุณ.*นะคะ/,
        /ขออภัย.*นะคะ/,
        /ไว้โอกาสหน้า/,
        /จะบันทึกคำขอ/,
        /รับทราบค่ะ/,
      ];

      const isFarewell = farewellPatterns.some((pattern) =>
        pattern.test(transcript),
      );

      if (isFarewell) {
        return res.json({
          action: "hangup",
          outcome: state.outcome,
        });
      }

      return res.json({ action: "continue" });
    }

    // วิเคราะห์เฉพาะข้อความล่าสุดจากลูกค้า
    if (role !== "user" || state.pendingHangup) {
      return res.json({ action: "continue" });
    }

    const fullTranscript = state.transcript.join("\n");

    const analysis = await analyzeLiveIntent(fullTranscript);

    if (analysis.action === "HANGUP") {
      if (analysis.outcome === "DO_NOT_CALL") {
        await addToDoNotCall(customerId);
      }

      state.pendingHangup = true;
      state.outcome = analysis.outcome;
    }

    return res.json({ action: "continue" });
  } catch (error) {
    console.error("Transcript analysis failed:", error.message);

    return res.status(500).json({
      action: "continue",
    });
  }
});

// Reset transcript
app.post("/api/reset-transcript", (req, res) => {
  const { customerId } = req.body;

  if (!customerId) {
    return res.status(400).json({ error: "Missing customerId" });
  }

  liveCallStates.set(customerId, {
    transcript: [],
    pendingHangup: false,
    outcome: null,
  });

  return res.json({ success: true });
});

app.listen(PORT, () => {
  console.log(`OSUKA Voicebot Demo: http://localhost:${PORT}`);
});
