# OSUKA AI Voicebot

ระบบ AI Voicebot สำหรับโทรหาลูกค้าเพื่อแนะนำสินค้า OSUKA ตอบคำถามเกี่ยวกับสินค้า ตรวจสอบความสนใจ และบันทึกผลการสนทนาลง Mock CRM

## 1. Technology Stack

| Component      | Technology                   |
| -------------- | ---------------------------- |
| Voice Platform | Vapi                         |
| LLM            | Google Gemini                |
| Speech-to-Text | Deepgram Nova 3 Multilingual |
| Text-to-Speech | Cartesia Sonic               |
| Backend        | Node.js / Express            |
| CRM            | OSUKA Mock CRM (Python)      |

## 2. Prerequisites

ติดตั้งเครื่องมือดังต่อไปนี้ก่อนเริ่มใช้งาน:

- Node.js และ npm
- Python 3
- ngrok
- บัญชี [Vapi](https://vapi.ai/)
- API Key จาก Google Gemini
- API Key และการตั้งค่าบริการ Voice Provider ที่ใช้งาน

**หมายเหตุ:** บริการภายนอกอาจมีค่าใช้จ่ายตามแพ็กเกจและปริมาณการใช้งาน

## 3. Project Structure

```text
.
├── demo/                 # Demo recording and transcript
├── public/               # Web application
├── src/                  # Backend source code
├── tests/                # Automated tests
├── .env.example          # Environment variable template
├── CONVERSATION_DESIGN.md
├── QA_TEST_REPORT.md
├── package.json
├── ssw_customers_synthetic.csv
├── ssw_price_list_synthetic.csv
├── ssw_product_page_OCPS427-D1_03Dec26.txt
└── ssw_mock_crm_server.py
```

## 4. Installation

ติดตั้ง Dependencies:

```bash
npm install
```

สร้างไฟล์ `.env` โดยอ้างอิงจาก `.env.example` และกำหนด API Keys รวมถึงค่าการเชื่อมต่อตามที่โปรเจกต์ต้องการ

## 5. Vapi Configuration

1. สมัครและเข้าสู่ระบบ Vapi
2. สร้าง Assistant และกำหนด Model, STT และ TTS ตาม Technology Stack
3. ตั้งค่า Server URL ให้ชี้ไปยัง Backend Webhook:

```text
https://<ngrok-domain>/api/vapi/webhook
```

4. เปิดใช้งาน `end-of-call-report` Server Message
5. กำหนด API Key และ Assistant ID ใน Environment Variables

## 6. Running the Application

เปิด Terminal แยกกัน 3 หน้าต่าง

**Terminal 1 — Mock CRM**

```bash
python ssw_mock_crm_server.py
```

**Terminal 2 — Backend**

```bash
npm start
```

**Terminal 3 — ngrok**

```bash
ngrok http <backend-port>
```

จากนั้นเปิด Web Application ตาม Local URL ที่ Backend กำหนด

## 7. Automated Tests

รันทดสอบด้วยคำสั่ง:

```bash
npm test
```

ผลการทดสอบล่าสุด:

- Total Tests: 50
- Passed: 50
- Failed: 0

## 8. Assessment Deliverables

- `CONVERSATION_DESIGN.md` — Conversation Flow และ Business Rules
- `QA_TEST_REPORT.md` — ผลการทดสอบระบบ
- `demo/` — Demo Recording และ Transcript

## 9. Security Notes

- ห้าม Commit ไฟล์ `.env` หรือ API Keys ลง Git
- ใช้ข้อมูลลูกค้าสังเคราะห์สำหรับการทดสอบ
- ตรวจสอบ `.gitignore` ก่อน Commit และ Push
