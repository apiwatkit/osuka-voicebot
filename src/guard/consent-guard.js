const { CONSENT_ENUM } = require("../enum/consent.enum");

function checkConsent(customer) {
  let result = null;

  const consent = customer.call_consent?.trim().toLowerCase();

  if (consent === "yes") {
    result = CONSENT_ENUM.ALLOWED;
  }

  if (consent === "no") {
    result = CONSENT_ENUM.NOT_ALLOWED;
  }

  if (consent === "unknown") {
    result = CONSENT_ENUM.UNKNOWN;
  }

  return result;
}

module.exports = { checkConsent };
