function checkCallAllowed(consent, haveProduct) {
  return !haveProduct && ["ALLOWED", "UNKNOWN"].includes(consent);
}

module.exports = { checkCallAllowed };
