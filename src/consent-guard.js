
function checkConsent(customer) {
  if (!customer) {
    return {
      allowed: false,
      status: "INVALID_CUSTOMER",
      message: "ไม่พบข้อมูลลูกค้า"
    };
  }

  const consent = customer.call_consent
    ?.trim()
    .toLowerCase();

  if (consent === "yes") {
    return {
      allowed: true,
      status: "ALLOWED",
      message: "ลูกค้าอนุญาตให้โทร"
    };
  }

  if (consent === "no") {
    return {
      allowed: false,
      status: "DO_NOT_CALL",
      message: "ลูกค้าไม่อนุญาตให้โทร"
    };
  }

  if (consent === "unknown") {
    return {
      allowed: false,
      status: "NEED_PERMISSION",
      message: "ต้องขออนุญาตก่อนเสนอขาย"
    };
  }

  return {
    allowed: false,
    status: "INVALID_CONSENT",
    message: "สถานะ Consent ไม่ถูกต้อง"
  };
}

module.exports = { checkConsent };
