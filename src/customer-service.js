
const { loadCustomers } = require("./customer-loader");
const { checkConsent } = require("./consent-guard");
const { isDoNotCall } = require("./do-not-call-service");

function getCustomerById(customerId) {
  const customers = loadCustomers();

  const customer = customers.find(
    (item) => item.customer_id === customerId
  );

  if (!customer) {
    return {
      success: false,
      callAllowed: false,
      offerAllowed: false,
      status: "CUSTOMER_NOT_FOUND"
    };
  }

  if (isDoNotCall(customerId)) {
    return {
      success: false,
      customer,
      callAllowed: false,
      offerAllowed: false,
      status: "DO_NOT_CALL",
      message: "ลูกค้าขอหยุดการติดต่อ"
    };
  }

  const consent = checkConsent(customer);

  if (consent.status === "DO_NOT_CALL") {
    return {
      success: false,
      customer,
      callAllowed: false,
      offerAllowed: false,
      status: "DO_NOT_CALL",
      message: consent.message
    };
  }

  if (consent.status === "NEED_PERMISSION") {
    return {
      success: true,
      customer,
      callAllowed: true,
      offerAllowed: false,
      status: "NEED_PERMISSION",
      message: "โทรเพื่อขออนุญาตก่อนเสนอขายเท่านั้น"
    };
  }

  if (consent.status !== "ALLOWED") {
    return {
      success: false,
      customer,
      callAllowed: false,
      offerAllowed: false,
      status: consent.status,
      message: consent.message
    };
  }

  return {
    success: true,
    customer,
    callAllowed: true,
    offerAllowed: true,
    status: "READY_TO_CALL",
    message: "ลูกค้าพร้อมสำหรับการโทร"
  };
}

module.exports = { getCustomerById };
