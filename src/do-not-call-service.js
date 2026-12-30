const fs = require("fs");
const path = require("path");

function createDoNotCallService(
  filePath = path.join(__dirname, "../do-not-call.json"),
) {
  function addToDoNotCall(customerId) {
    let records = [];

    if (fs.existsSync(filePath)) {
      records = JSON.parse(fs.readFileSync(filePath, "utf8"));
    }

    if (!records.includes(customerId)) {
      records.push(customerId);
    }

    fs.writeFileSync(filePath, JSON.stringify(records, null, 2), "utf8");

    return true;
  }

  function isDoNotCall(customerId) {
    if (!fs.existsSync(filePath)) {
      return false;
    }

    const records = JSON.parse(fs.readFileSync(filePath, "utf8"));

    return records.includes(customerId);
  }

  return { addToDoNotCall, isDoNotCall };
}

const defaultService = createDoNotCallService();

module.exports = {
  createDoNotCallService,
  addToDoNotCall: defaultService.addToDoNotCall,
  isDoNotCall: defaultService.isDoNotCall,
};
