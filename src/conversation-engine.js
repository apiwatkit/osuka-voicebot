const { addToDoNotCall } = require("./do-not-call-service");

const { CONVERSATION_MESSAGES } =
  require("./messages/conversation-messages");

const { CONSENT_MESSAGES } =
  require("./messages/consent-messages");

const { SALES_MESSAGES } =
  require("./messages/sales-messages");

const { OBJECTION_MESSAGES } =
  require("./messages/objection-messages");

class ConversationEngine {
  constructor(customer) {
    this.customer = customer;
    this.state = "START";
    this.permissionGranted = customer.call_consent === "yes";
    this.turnCount = 0;
    this.ended = false;
  }

  start() {
    if (this.customer.call_consent === "no") {
      this.ended = true;
      this.state = "ENDED";
      return CONVERSATION_MESSAGES.GOODBYE;
    }

    this.state = "OPENING";

    return CONVERSATION_MESSAGES.OPENING(
      this.customer.first_name_th
    );
  }

  handleResponse(message) {
    if (this.ended) {
      return CONVERSATION_MESSAGES.CONVERSATION_ENDED;
    }

    this.turnCount++;

    const text = String(message || "").trim().toLowerCase();

    if (!text) {
      return CONVERSATION_MESSAGES.ASK_REPEAT;
    }

    // ตรวจสอบคำขอห้ามติดต่อก่อน Logic อื่นเสมอ
    if (this.isDoNotCallRequest(text)) {
      addToDoNotCall(this.customer.customer_id);

      this.ended = true;
      this.state = "ENDED";

      return CONVERSATION_MESSAGES.DO_NOT_CALL;
    }

    switch (this.state) {
      case "OPENING":
        if (this.isNegative(text)) {
          this.ended = true;
          this.state = "ENDED";
          return CONVERSATION_MESSAGES.NOT_AVAILABLE;
        }

        if (this.isPositive(text)) {
          this.state = "IDENTITY_CHECK";

          return CONVERSATION_MESSAGES.IDENTITY_CHECK(
            this.customer.first_name_th
          );
        }

        return CONVERSATION_MESSAGES.ASK_REPEAT;

      case "IDENTITY_CHECK":
        if (this.isNegative(text)) {
          this.ended = true;
          this.state = "ENDED";
          return CONVERSATION_MESSAGES.IDENTITY_REJECTED;
        }

        if (this.isPositive(text)) {
          if (this.customer.call_consent === "unknown") {
            this.state = "CONSENT_CHECK";
            return CONSENT_MESSAGES.REQUEST;
          }

          if (this.customer.call_consent === "yes") {
            this.state = "PRODUCT_INTRO";
            return SALES_MESSAGES.PRODUCT_INTRO;
          }
        }

        return CONVERSATION_MESSAGES.ASK_REPEAT;

      case "CONSENT_CHECK":
        if (this.isNegative(text)) {
          this.ended = true;
          this.state = "ENDED";
          return CONSENT_MESSAGES.REJECTED;
        }

        if (this.isPositive(text)) {
          this.permissionGranted = true;
          this.state = "PRODUCT_INTRO";

          return SALES_MESSAGES.PRODUCT_INTRO;
        }

        return CONSENT_MESSAGES.UNCLEAR;

      case "PRODUCT_INTRO":
        if (this.isNegative(text)) {
          this.ended = true;
          this.state = "ENDED";
          return OBJECTION_MESSAGES.NOT_INTERESTED;
        }

        if (this.isPositive(text)) {
          this.state = "PRODUCT_QUESTION";
          return SALES_MESSAGES.PRODUCT_BENEFIT;
        }

        return OBJECTION_MESSAGES.UNKNOWN_OBJECTION;

      case "PRODUCT_QUESTION":
        if (this.isPriceObjection(text)) {
          return OBJECTION_MESSAGES.TOO_EXPENSIVE;
        }

        if (this.isAlreadyHaveProduct(text)) {
          return OBJECTION_MESSAGES.ALREADY_HAVE_PRODUCT;
        }

        if (this.isNeedMoreTime(text)) {
          this.ended = true;
          this.state = "ENDED";
          return OBJECTION_MESSAGES.NEED_MORE_TIME;
        }

        return SALES_MESSAGES.UNKNOWN_ANSWER;

      default:
        this.ended = true;
        this.state = "ENDED";
        return CONVERSATION_MESSAGES.GOODBYE;
    }
  }

  isPositive(text) {
    if (this.isNegative(text)) return false;

    return [
      "ใช่",
      "ถูกต้อง",
      "สะดวก",
      "ได้",
      "อนุญาต",
      "ยินดี",
      "สนใจ",
      "ตกลง"
    ].some(word => text.includes(word));
  }

  isNegative(text) {
    return [
      "ไม่สะดวก",
      "ไม่ใช่",
      "ไม่อนุญาต",
      "ไม่ต้องการ",
      "ไม่เอา",
      "ไม่สนใจ",
      "ไม่ครับ",
      "ไม่ค่ะ",
      "ไม่ได้",
      "ไม่"
    ].some(word => text.includes(word));
  }

  isDoNotCallRequest(text) {
    return [
      "ไม่ต้องโทร",
      "ไม่ต้องโทรมาอีก",
      "ไม่ต้องติดต่ออีก",
      "หยุดโทร",
      "เลิกโทร",
      "หยุดติดต่อ",
      "อย่าโทรมา",
      "ห้ามโทร",
      "ยกเลิกการติดต่อ",
      "ลบเบอร์"
    ].some(phrase => text.includes(phrase));
  }

  isPriceObjection(text) {
    return [
      "แพง",
      "ราคา",
      "งบไม่พอ"
    ].some(word => text.includes(word));
  }

  isAlreadyHaveProduct(text) {
    return [
      "มีแล้ว",
      "มีใช้อยู่แล้ว",
      "ซื้อแล้ว"
    ].some(word => text.includes(word));
  }

  isNeedMoreTime(text) {
    return [
      "ขอคิดดูก่อน",
      "ขอเวลาตัดสินใจ",
      "ยังไม่ตัดสินใจ"
    ].some(word => text.includes(word));
  }
}

module.exports = { ConversationEngine };
