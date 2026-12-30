const { VapiClient } = require("@vapi-ai/server-sdk");

if (!process.env.VAPI_PRIVATE_API_KEY) {
  throw new Error("Missing VAPI_PRIVATE_API_KEY");
}

const vapi = new VapiClient({
  token: process.env.VAPI_PRIVATE_API_KEY,
});

module.exports = vapi;
