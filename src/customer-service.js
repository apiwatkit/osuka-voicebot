const { loadCustomers } = require("./customer-loader");
const { checkConsent } = require("./guard/consent-guard");
const { checkHaveProduct } = require("./guard/product-guard");
const { isDoNotCall } = require("./do-not-call-service");
const { CONSENT_ENUM } = require("./enum/consent.enum");

function createCustomerService(dependencies = {}) {
  const loadCustomersFn = dependencies.loadCustomers || loadCustomers;
  const checkConsentFn = dependencies.checkConsent || checkConsent;
  const checkHaveProductFn = dependencies.checkHaveProduct || checkHaveProduct;
  const isDoNotCallFn = dependencies.isDoNotCall || isDoNotCall;

  function getCustomerById(customerId) {
    const customers = loadCustomersFn();

    const customer = customers.find((item) => item.customer_id === customerId);

    if (!customer) {
      throw new Error(`Customer not found: ${customerId}`);
    }

    const haveProduct = checkHaveProductFn(customer);

    if (isDoNotCallFn(customerId)) {
      return {
        customer,
        consent: CONSENT_ENUM.DO_NOT_CALL,
        haveProduct,
      };
    }

    const consent = checkConsentFn(customer);

    return {
      customer,
      consent,
      haveProduct,
    };
  }

  return { getCustomerById };
}

const defaultService = createCustomerService();

module.exports = {
  createCustomerService,
  getCustomerById: defaultService.getCustomerById,
};
