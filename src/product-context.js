const fs = require("fs");
const path = require("path");

const productPagePath = path.join(
  __dirname,
  "../ssw_product_page_OCPS427-D1_03Dec26.txt",
);

const priceListPath = path.join(__dirname, "../ssw_price_list_synthetic.csv");

function loadProductContext() {
  const productContext = fs.readFileSync(productPagePath, "utf8");

  const priceContext = fs.readFileSync(priceListPath, "utf8");

  return {
    productContext,
    priceContext,
  };
}

module.exports = { loadProductContext };
