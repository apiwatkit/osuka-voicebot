import Vapi from "@vapi-ai/web";

const startButton = document.getElementById("start-call");
const endButton = document.getElementById("end-call");
const statusElement = document.getElementById("status");
const transcriptElement = document.getElementById("transcript");
const customerSelect = document.getElementById("customer-select");
const customerInfo = document.getElementById("customer-info");

let vapi = null;
let assistantId = null;
let customers = [];
let currentCustomer = null;
let hangupRequested = false;
let transcriptQueue = Promise.resolve();

function setStatus(message) {
  statusElement.textContent = message;
}

function addTranscript(role, text) {
  const paragraph = document.createElement("p");
  const speaker = role === "assistant" ? "OSUKA AI" : "ลูกค้า";
  paragraph.textContent = `${speaker}: ${text}`;
  transcriptElement.appendChild(paragraph);
}

function updateCustomerInfo(customer) {
  if (!customer) {
    customerInfo.innerHTML = `
      <p>Customer ID: -</p>
      <p>ชื่อลูกค้า: -</p>
      <p>Consent: -</p>
      <p>Have Product: -</p>
      <p>สถานะการโทร: -</p>
    `;
    return;
  }

  customerInfo.innerHTML = `
    <p>Customer ID: ${customer.customerId}</p>
    <p>ชื่อลูกค้า: ${customer.firstName}</p>
    <p>Consent: ${customer.consent ?? "-"}</p>
    <p>Have Product: ${customer.haveProduct ? "มีสินค้าแล้ว" : "ไม่มีสินค้า"}</p>
    <p>สถานะการโทร: ${customer.callAllowed ? "โทรได้" : "โทรไม่ได้"}</p>
  `;
}

function updateStartButton() {
  const selectedCustomer = customers.find(
    (customer) => customer.customerId === customerSelect.value,
  );

  startButton.disabled = !(
    vapi &&
    selectedCustomer &&
    selectedCustomer.callAllowed
  );
}

async function loadCustomerList() {
  try {
    const response = await fetch("/api/customers");

    if (!response.ok) {
      throw new Error("ไม่สามารถโหลดรายชื่อลูกค้าได้");
    }

    customers = await response.json();

    customerSelect.replaceChildren();

    const defaultOption = document.createElement("option");
    defaultOption.value = "";
    defaultOption.textContent = "-- เลือกลูกค้า --";
    customerSelect.appendChild(defaultOption);

    customers.forEach((customer) => {
      const option = document.createElement("option");

      option.value = customer.customerId;

      const haveProductLabel =
        customer.haveProduct === true
          ? "มีสินค้าแล้ว"
          : customer.haveProduct === false
            ? "ไม่มีสินค้า"
            : "ไม่ทราบ";

      const callStatusLabel = customer.callAllowed ? "โทรได้" : "โทรไม่ได้";

      option.textContent =
        `${customer.customerId} - ${customer.firstName} | ` +
        `Consent: ${customer.consent ?? "-"} | ` +
        `Have Product: ${haveProductLabel} | ` +
        `${callStatusLabel}`;

      option.disabled = !customer.callAllowed;

      customerSelect.appendChild(option);
    });
  } catch (error) {
    console.error("Load Customer Error:", error);

    customerSelect.replaceChildren();

    const option = document.createElement("option");
    option.value = "";
    option.textContent = "โหลดข้อมูลลูกค้าไม่สำเร็จ";

    customerSelect.appendChild(option);
  }
}

customerSelect.addEventListener("change", () => {
  const selectedCustomer = customers.find(
    (customer) => customer.customerId === customerSelect.value,
  );

  currentCustomer = selectedCustomer ?? null;

  updateCustomerInfo(selectedCustomer);
  updateStartButton();
});

async function initializeVapi() {
  try {
    const response = await fetch("/api/config");

    if (!response.ok) {
      throw new Error("ไม่สามารถโหลด Vapi configuration ได้");
    }

    const config = await response.json();

    assistantId = config.assistantId;
    vapi = new Vapi(config.publicKey);

    vapi.on("call-start", () => {
      setStatus("กำลังสนทนา");
      startButton.disabled = true;
      endButton.disabled = false;
    });

    vapi.on("call-end", () => {
      setStatus("จบการสนทนาแล้ว");

      endButton.disabled = true;
      hangupRequested = false;
      transcriptQueue = Promise.resolve();
      currentCustomer = null;

      updateStartButton();
    });

    vapi.on("message", (message) => {
      if (
        message.type !== "transcript" ||
        message.transcriptType !== "final" ||
        typeof message.transcript !== "string"
      ) {
        return;
      }

      addTranscript(message.role, message.transcript);

      if (
        !["user", "assistant"].includes(message.role) ||
        hangupRequested ||
        !currentCustomer
      ) {
        return;
      }

      const customerId = currentCustomer.customerId;

      transcriptQueue = transcriptQueue.then(async () => {
        if (hangupRequested) return;

        try {
          const response = await fetch("/api/analyze-transcript", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              customerId,
              role: message.role,
              transcript: message.transcript,
            }),
          });

          if (!response.ok) {
            throw new Error("Transcript API failed");
          }

          const result = await response.json();

          if (result.action === "hangup" && !hangupRequested) {
            hangupRequested = true;
            await vapi.stop();
          }
        } catch (error) {
          console.error("Transcript analysis error:", error);
        }
      });
    });

    vapi.on("error", (error) => {
      console.error("Vapi Error Detail:", JSON.stringify(error, null, 2));
      console.error("Vapi Error Raw:", error);

      setStatus("เกิดข้อผิดพลาดในการสนทนา");
      endButton.disabled = true;
      updateStartButton();
    });

    setStatus("พร้อมทดสอบ");
  } catch (error) {
    console.error(error);
    setStatus("ไม่สามารถเชื่อมต่อ Vapi ได้");
    startButton.disabled = true;
    endButton.disabled = true;
  }
}

startButton.addEventListener("click", async () => {
  if (!vapi || !assistantId) return;

  const customerId = customerSelect.value;

  if (!customerId) {
    setStatus("กรุณาเลือกลูกค้าก่อน");
    return;
  }

  startButton.disabled = true;
  setStatus("กำลังตรวจสอบสิทธิ์การโทร...");
  transcriptElement.replaceChildren();

  try {
    const response = await fetch("/api/calls/authorize", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ customerId }),
    });

    const result = await response.json();

    if (!response.ok || !result.callAllowed) {
      throw new Error(result.message || "ลูกค้ารายนี้ไม่ผ่านเงื่อนไขการโทร");
    }

    const customer = result.customer;
    currentCustomer = customer;
    const productContext = result.productContext;
    const priceContext = result.priceContext;

    setStatus("กำลังเชื่อมต่อ Vapi...");

    const configResponse = await fetch("/api/assistant-config", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        customerName: customer.firstName,
        customerConsent: customer.consent,
        productContext,
        priceContext,
      }),
    });

    if (!configResponse.ok) {
      throw new Error("ไม่สามารถโหลด Assistant Config ได้");
    }

    const assistantConfig = await configResponse.json();

    const resetResponse = await fetch("/api/reset-transcript", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        customerId: customer.customerId,
      }),
    });

    if (!resetResponse.ok) {
      throw new Error("ไม่สามารถเริ่ม Transcript Session ได้");
    }

    hangupRequested = false;
    transcriptQueue = Promise.resolve();
    await vapi.start(assistantId, {
      variableValues: {
        customer_id: customer.customerId,
        customer_name: customer.firstName,
        customer_trade: customer.trade,
        customer_consent: customer.consent,
        product_context: productContext,
        price_context: priceContext,
        first_message: assistantConfig.firstMessage,
        system_prompt: assistantConfig.systemPrompt,
      },
    });
  } catch (error) {
    console.error("Start Call Error:", error);
    currentCustomer = null;
    setStatus(error.message || "เริ่มการสนทนาไม่สำเร็จ");
    updateStartButton();
    endButton.disabled = true;
  }
});

endButton.addEventListener("click", async () => {
  if (!vapi) return;

  endButton.disabled = true;

  try {
    await vapi.stop();
  } catch (error) {
    console.error("End Call Error:", error);
    setStatus("ไม่สามารถจบการสนทนาได้");
  }
});

async function initializeApp() {
  await loadCustomerList();
  await initializeVapi();

  updateCustomerInfo(null);
  updateStartButton();
}

initializeApp();
