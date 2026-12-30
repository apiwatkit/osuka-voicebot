async function saveCallOutcome(payload) {
  const baseUrl = process.env.CRM_API_URL;

  if (!baseUrl) {
    throw new Error("Missing CRM_API_URL");
  }

  const response = await fetch(`${baseUrl}/call-outcome`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.detail || result.error || "CRM request failed");
  }

  return result;
}

module.exports = { saveCallOutcome };
