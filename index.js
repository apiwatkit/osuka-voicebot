
const { loadCustomers } = require("./src/customer-loader");
const { checkConsent } = require("./src/consent-guard");

const customers = loadCustomers();

console.log("OSUKA CONSENT GUARD TEST");
console.log("========================");

customers.forEach((customer) => {
  const result = checkConsent(customer);

  console.log(
    customer.customer_id,
    customer.first_name_th,
    result.status,
    result.message
  );
});
