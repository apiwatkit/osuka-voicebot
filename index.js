
const { getCustomerById } = require("./src/customer-service");
const { addToDoNotCall } = require("./src/do-not-call-service");

addToDoNotCall("C001");

const testCustomers = ["C001", "C005", "C008"];

for (const customerId of testCustomers) {
  const result = getCustomerById(customerId);

  console.log("\n========================");
  console.log("Customer:", customerId);
  console.log("Status:", result.status);
  console.log("Call Allowed:", result.callAllowed);
  console.log("Offer Allowed:", result.offerAllowed);
  console.log("Message:", result.message);
}
