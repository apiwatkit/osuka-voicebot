const fs = require("fs");
const path = require("path");

const donotcallFile = path.join(
  __dirname,
  "../data/do-not-call.json"
);

function addToDoNotCall(customerId) {
  let records = [];

  if (fs.existsSync(donotcallFile)) {
    records = JSON.parse(
      fs.readFileSync(donotcallFile, "utf8")
    );
  }

  if (!records.includes(customerId)) {
    records.push(customerId);
  }

  fs.writeFileSync(
    donotcallFile,
    JSON.stringify(records, null, 2),
    "utf8"
  );

  return true;
}

function isDoNotCall(customerId) {
  if (!fs.existsSync(donotcallFile)) {
    return false;
  }

  const records = JSON.parse(
    fs.readFileSync(donotcallFile, "utf8")
  );

  return records.includes(customerId);
}

module.exports = { addToDoNotCall, isDoNotCall };
