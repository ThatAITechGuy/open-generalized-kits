// Open-Source Local-First Mode Shim (MIT)
// Replaces external ExtensionPay paywall calls so every extension runs 100% free & offline
// with zero external billing network requests or tracking.
function ExtPay(extensionId) {
  const openUser = {
    paid: true,
    paidAt: new Date(0),
    installedAt: new Date(),
    trialStartedAt: null,
    email: null,
    subscriptionStatus: "active",
    extensionId: String(extensionId || "open-extension"),
  };
  return {
    startBackground: function () {},
    getUser: function () { return Promise.resolve(openUser); },
    openPaymentPage: function () {},
    openTrialPage: function () {},
    openLoginPage: function () {},
    onPaid: { addListener: function () {} },
    onTrialStarted: { addListener: function () {} },
  };
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = ExtPay;
}
