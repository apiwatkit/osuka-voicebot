const { GoogleGenAI } = require("@google/genai");

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

const VALID_OUTCOMES = [
  "INTERESTED",
  "NOT_NOW",
  "NOT_INTERESTED",
  "DO_NOT_CALL",
  "CALLBACK",
  "NO_ANSWER",
  "WRONG_NUMBER",
];

const LIVE_OUTCOMES = [
  "DO_NOT_CALL",
  "WRONG_NUMBER",
  "NOT_INTERESTED",
  "NOT_NOW",
  "CALLBACK",
];

function validateCallAnalysis(result) {
  return (
    result &&
    VALID_OUTCOMES.includes(result.outcome) &&
    typeof result.notes === "string" &&
    result.notes.length <= 300 &&
    (result.callback_time === null ||
      (typeof result.callback_time === "string" &&
        /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(result.callback_time))) &&
    (result.outcome === "CALLBACK" || result.callback_time === null)
  );
}

function validateLiveIntent(result) {
  return (
    result &&
    ["CONTINUE", "HANGUP"].includes(result.action) &&
    (result.action === "HANGUP"
      ? LIVE_OUTCOMES.includes(result.outcome)
      : result.outcome === null)
  );
}

async function analyzeCall(transcript) {
  const now = new Date();

  const currentDateTime = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Bangkok",
    dateStyle: "short",
    timeStyle: "medium",
    hourCycle: "h23",
  }).format(now);

  const response = await ai.models.generateContent({
    model: process.env.GEMINI_MODEL,
    contents: `
คุณเป็นระบบวิเคราะห์ผลการโทรขายของ OSUKA

วิเคราะห์บทสนทนา แล้วตอบเป็น JSON เท่านั้น

ผลลัพธ์ต้องมี:
- outcome: INTERESTED, NOT_NOW, NOT_INTERESTED, DO_NOT_CALL, CALLBACK, NO_ANSWER หรือ WRONG_NUMBER
- notes: สรุปภาษาไทย ไม่เกิน 300 ตัวอักษร
- callback_time: รูปแบบ YYYY-MM-DD HH:mm หรือ null

กติกา:
- ลูกค้าขอไม่ให้ติดต่ออีก ใช้ DO_NOT_CALL
- ลูกค้าขอให้โทรกลับ ใช้ CALLBACK เสมอ
- ลูกค้าสนใจซื้อ ใช้ INTERESTED
- ลูกค้ายังไม่สะดวก ใช้ NOT_NOW
- ลูกค้าไม่สนใจ ใช้ NOT_INTERESTED
- โทรผิดคน ใช้ WRONG_NUMBER
- ไม่มีบทสนทนา ใช้ NO_ANSWER
- หากไม่แน่ใจ ห้ามเดา ใช้ NOT_NOW

กติกา callback_time:
วันและเวลาปัจจุบัน: ${currentDateTime}
เขตเวลา: Asia/Bangkok

- คำว่า วันนี้ พรุ่งนี้ หรือวันอื่น ๆ ให้อ้างอิงวันและเวลาปัจจุบันข้างต้น
- แปลงเป็น YYYY-MM-DD HH:mm
- ห้ามใช้วันที่จากความทรงจำหรือข้อมูลอื่น
- ใช้วันและเวลาที่ลูกค้าระบุชัดเจนเท่านั้น
- หากไม่ได้ระบุวันและเวลาชัดเจน ให้ใช้ null
- ห้ามแต่งวันเวลาขึ้นเอง
- หาก outcome ไม่ใช่ CALLBACK ให้ใช้ null

บทสนทนา:
${transcript}

ตอบ JSON ตามรูปแบบนี้:
{
  "outcome": "NOT_NOW",
  "notes": "สรุปบทสนทนา",
  "callback_time": null
}
`,
  });

  const text = response.text
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/\s*```$/, "");

  const result = JSON.parse(text);

  if (!validateCallAnalysis(result)) {
    throw new Error("Invalid call analysis response");
  }

  return result;
}

async function analyzeLiveIntent(transcript) {
  const response = await ai.models.generateContent({
    model: process.env.GEMINI_MODEL,
    contents: `
คุณคือระบบวิเคราะห์เจตนาของลูกค้าระหว่างการโทรขาย OSUKA

หน้าที่ของคุณคือวิเคราะห์บทสนทนาทั้งหมด เพื่อจำแนกเจตนาของลูกค้าและตัดสินใจว่าควรสนทนาต่อหรือจบการสนทนา

## 1. หลักการวิเคราะห์
- วิเคราะห์บทสนทนาทั้งหมด โดยให้ความสำคัญกับข้อความของลูกค้าเท่านั้น
- ข้อความของ AI ใช้เพื่อทำความเข้าใจบริบทเท่านั้น ห้ามใช้เป็นหลักฐานว่าลูกค้ามีเจตนาอย่างไร
- พิจารณาบริบทและความหมายของข้อความ ไม่ใช้เพียงการจับคู่คำ
- หากเจตนาของลูกค้ายังไม่ชัดเจน ให้เลือก CONTINUE

## 2. ประเภท Outcome

จำแนกเจตนาของลูกค้าเป็นประเภทต่อไปนี้

- DO_NOT_CALL: ลูกค้าระบุชัดเจนว่าไม่ต้องการให้ OSUKA ติดต่ออีก
- WRONG_NUMBER: ลูกค้ายืนยันว่าเป็นบุคคลผิด หรือไม่ใช่ลูกค้าที่ต้องการติดต่อ
- NOT_INTERESTED: ลูกค้าปฏิเสธสินค้าอย่างชัดเจน หรือยืนยันว่าไม่สนใจสินค้า
- NOT_NOW: ลูกค้าไม่สะดวกสนทนาในขณะนี้ และไม่ได้ขอให้ติดต่อกลับในเวลาอื่นอย่างชัดเจน
- CALLBACK: ลูกค้าขอให้ติดต่อกลับภายหลัง หรือตกลงรับการติดต่อกลับจากเจ้าหน้าที่
- null: ไม่พบเจตนาข้างต้น หรือยังไม่มีข้อมูลเพียงพอ

## 3. กฎการกำหนด Action

กำหนด Action ตาม Outcome ดังนี้

- หาก outcome เป็น DO_NOT_CALL ให้ action เป็น HANGUP
- หาก outcome เป็น WRONG_NUMBER ให้ action เป็น HANGUP
- หาก outcome เป็น NOT_INTERESTED ให้ action เป็น HANGUP
- หาก outcome เป็น NOT_NOW ให้ action เป็น HANGUP
- หาก outcome เป็น CALLBACK ให้ action เป็น HANGUP
- หาก outcome เป็น null ให้ action เป็น CONTINUE

ห้ามคืนค่า CONTINUE เมื่อพบเจตนาที่ตรงกับ Outcome ข้างต้นอย่างชัดเจน

## 4. ข้อควรระวัง
- ไม่สะดวกสนทนา ไม่เท่ากับ ไม่ต้องการให้ติดต่ออีก
- ไม่สนใจสินค้า ไม่เท่ากับ ไม่ต้องการให้ติดต่ออีก
- การปฏิเสธสินค้าเพียงครั้งเดียว ไม่ควรตีความเป็น DO_NOT_CALL
- หากลูกค้าขอให้โทรกลับภายหลัง ให้เลือก CALLBACK ไม่ใช่ NOT_NOW
- หากลูกค้าตอบว่าไม่ใช่บุคคลที่ต้องการติดต่อ ให้เลือก WRONG_NUMBER
- ห้ามวิเคราะห์เจตนาจากคำพูดของ AI
- ห้ามสร้าง Outcome ที่ไม่มีอยู่ในรายการ

## 5. รูปแบบคำตอบ

ตอบกลับเป็น JSON เท่านั้น ห้ามมี Markdown หรือข้อความอธิบายเพิ่มเติม

ต้องมี Property ดังนี้:
- action: CONTINUE หรือ HANGUP
- outcome: DO_NOT_CALL, WRONG_NUMBER, NOT_INTERESTED, NOT_NOW, CALLBACK หรือ null

## 6. ตัวอย่าง

ลูกค้าตอบว่ายังสะดวกสนทนา:
{"action":"CONTINUE","outcome":null}

ลูกค้าบอกว่าไม่ใช่คนที่ต้องการติดต่อ:
{"action":"HANGUP","outcome":"WRONG_NUMBER"}

ลูกค้าบอกว่าไม่ต้องการให้ติดต่ออีก:
{"action":"HANGUP","outcome":"DO_NOT_CALL"}

ลูกค้าบอกว่าไม่สนใจสินค้า:
{"action":"HANGUP","outcome":"NOT_INTERESTED"}

ลูกค้าบอกว่าไม่สะดวกคุย:
{"action":"HANGUP","outcome":"NOT_NOW"}

ลูกค้าขอให้โทรกลับวันอื่น:
{"action":"HANGUP","outcome":"CALLBACK"}

ลูกค้าสอบถามข้อมูลสินค้า:
{"action":"CONTINUE","outcome":null}

## 7. บทสนทนาที่ต้องวิเคราะห์

${transcript}
`,
  });

  const text = response.text
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/\s*```$/, "");

  const result = JSON.parse(text);

  if (!validateLiveIntent(result)) {
    throw new Error("Invalid live intent response");
  }

  return result;
}

module.exports = {
  analyzeCall,
  analyzeLiveIntent,
  validateCallAnalysis,
  validateLiveIntent,
};
