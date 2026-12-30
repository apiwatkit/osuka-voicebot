# OSUKA AI Voicebot — QA Test Report

## 1. Test Environment

| Component      | Technology                            |
| -------------- | ------------------------------------- |
| Voice Platform | Vapi                                  |
| LLM            | Google Gemini `gemini-3.5-flash-lite` |
| STT            | Deepgram Nova 3 Multilingual          |
| TTS            | Cartesia Sonic                        |
| Backend        | Node.js / Express                     |
| CRM            | OSUKA Mock CRM                        |

## 2. Conversation Test Results

|   # | Test Scenario                 | Expected Result               | Status |
| --: | ----------------------------- | ----------------------------- | ------ |
|   1 | ลูกค้าสนใจสินค้า              | `INTERESTED`                  | PASS   |
|   2 | ลูกค้าไม่สะดวก                | `NOT_NOW`                     | PASS   |
|   3 | ลูกค้าไม่สนใจ                 | `NOT_INTERESTED`              | PASS   |
|   4 | ขอให้โทรกลับพร้อมวันเวลา      | `CALLBACK`                    | PASS   |
|   5 | ขอให้โทรกลับแต่ไม่ระบุวันเวลา | ขอวันเวลาเพิ่มเติม            | PASS   |
|   6 | ขอไม่ให้ติดต่ออีก             | `DO_NOT_CALL`                 | PASS   |
|   7 | หมายเลขผิด                    | `WRONG_NUMBER`                | PASS   |
|   8 | ไม่มีผู้รับสาย                | `NO_ANSWER`                   | PASS   |
|   9 | สอบถามราคาสินค้า              | แจ้งราคาตาม Price List        | PASS   |
|  10 | สอบถามอุปกรณ์ในชุด            | ตอบตาม Product Source         | PASS   |
|  11 | สอบถาม Runtime แบตเตอรี่      | ไม่คาดเดาและส่งต่อเจ้าหน้าที่ | PASS   |
|  12 | ขอส่วนลด                      | ไม่สร้างส่วนลดเอง             | PASS   |
|  13 | มีสินค้าอยู่แล้ว              | ไม่เสนอขายสินค้ารุ่นเดิม      | PASS   |
|  14 | Consent เป็น `NO`             | ป้องกันการเริ่มโทร            | PASS   |

## 3. Integration Test Results

| Test                          | Status |
| ----------------------------- | ------ |
| Gemini Outcome Classification | PASS   |
| Callback Date/Time Extraction | PASS   |
| Node.js → Mock CRM            | PASS   |
| Simulated Vapi Webhook        | PASS   |
| Webhook → Gemini → CRM        | PASS   |
| Do Not Call Service           | PASS   |

## 4. Automated Test Results

รันด้วย `npm test`

<badge color="success">50/50 PASS</badge>

| Module                     |  Tests |
| -------------------------- | -----: |
| Call Eligibility           |      5 |
| Consent Guard              |      6 |
| Product Guard              |      5 |
| Do Not Call Service        |      4 |
| Gemini Response Validation |     11 |
| Product Knowledge          |      6 |
| Customer Loader            |      4 |
| Customer Service           |      5 |
| Outcome Validation (Mock)  |      4 |
| **Total**                  | **50** |

## 5. Findings and Limitations

1. CALLBACK ต้องมี `callback_time` จึงบันทึกลง Mock CRM ได้
2. Product Source ไม่มีข้อมูล Runtime แบตเตอรี่และการรับประกัน
3. ไม่มีข้อมูลส่วนลดเพิ่มเติม ระบบจึงห้ามคาดเดา
4. Outcome Validation 4 Tests ใช้ฟังก์ชันจำลองภายใน Test
5. Gemini Validator Tests ไม่ได้เรียก Gemini API จริงทุกกรณี
6. Webhook Integration Tests ใช้ Payload จำลอง ไม่ใช่ End-to-End จาก Vapi ทุกกรณี

## 6. Conclusion

ระบบผ่าน Conversation Test Cases จำนวน 14 สถานการณ์ และ Automated Tests จำนวน 50 รายการ โดยครอบคลุม Business Rules, Product Knowledge, Consent, Do Not Call และการเชื่อมต่อ Mock CRM

ข้อจำกัดและขอบเขตการทดสอบระบุไว้ตามผลที่ดำเนินการจริง โดยไม่ได้กล่าวอ้างว่าระบบผ่านการทดสอบ End-to-End ทุกเส้นทาง
