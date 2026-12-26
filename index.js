
const { loadCustomers } = require("./src/customer-loader");

try {
  const customers = loadCustomers();

  console.log("\nCustomer Headers:");
  console.log(Object.keys(customers[0] || {}));

  console.log(customers);

} catch (error) {
  console.error("ERROR:", error.message);
}
