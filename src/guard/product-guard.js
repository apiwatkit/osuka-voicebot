function checkHaveProduct(customer) {
  let result = false;

  const lastProductCode = customer.last_product_code?.trim().toUpperCase();
  const rejectProductCode = ["OCPS427-D1"];

  if (rejectProductCode.includes(lastProductCode)) {
    result = true;
  }

  return result;
}

module.exports = { checkHaveProduct };
