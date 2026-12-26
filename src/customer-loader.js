
const fs = require("fs");
const path = require("path");
const { parse } = require("csv-parse/sync");

function loadCustomers() {
  const filePath = path.join(
    __dirname,
    "../data/ssw_customers_synthetic.csv"
  );

  if (!fs.existsSync(filePath)) {
    throw new Error("Customer CSV file not found!");
  }

  const fileContent = fs.readFileSync(filePath, "utf-8");

  const customers = parse(fileContent, {
    columns: true,
    skip_empty_lines: true,
    bom: true,
    trim: true
  });

  console.log("Loaded customers:", customers.length);

  return customers;
}

module.exports = { loadCustomers };
