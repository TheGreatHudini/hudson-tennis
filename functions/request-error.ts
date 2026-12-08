// Only expose known business-rule failures. Never forward raw database details.
export function requestError(error: { code?: string; message?: string }) {
  if (error.code === "23505")
    return "You already have a pending or approved request for this lesson type at that time. Choose a different time, or contact Hudson to change the existing request.";
  const messages: Record<string, string> = {
    "Date is outside the booking window":
      "That time is too soon or too far ahead. Choose a date within the booking window shown above and try again.",
    "Pending request limit reached":
      "You already have the maximum number of requests waiting for approval. Please wait for Hudson to review them before requesting another lesson.",
    "Invalid local time":
      "That time does not exist because the clocks change that day. Choose another time. All lesson times are Pacific.",
    "Lesson option is unavailable":
      "That lesson length is no longer available. Refresh this page and choose one of the current lesson options.",
    "Package is unavailable":
      "That package is no longer available for this lesson. Choose a current package or a single lesson.",
    "Court is unavailable":
      "That court is no longer available. Select another court or let Hudson recommend one.",
    "Business is in prelaunch":
      "Lesson requests are not open yet. Refresh the page to join the interest list.",
    "Verified email required":
      "Please sign in again to verify your email before requesting a lesson.",
    "Adult or guardian details required":
      "Enter the adult or guardian’s full name and confirm the consent checkbox.",
    "Request cannot be accepted":
      "We cannot accept an online request from this account. Please contact Hudson for help.",
  };
  return (
    messages[error.message || ""] ||
    "We couldn’t save your request. Please try again shortly. If it still fails, contact Hudson; your lesson has not been confirmed."
  );
}
