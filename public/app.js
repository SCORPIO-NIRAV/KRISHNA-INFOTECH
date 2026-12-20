const $ = id => document.getElementById(id);
$("year").textContent = new Date().getFullYear();

$("payForm").addEventListener("submit", async event => {
  event.preventDefault();
  const button = $("payBtn");
  const message = $("message");
  button.disabled = true;
  message.textContent = "Creating secure order…";
  try {
    const response = await fetch("/api/create-order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: $("name").value,
        reference: $("reference").value,
        amount: $("amount").value
      })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Unable to create order");
    if (!window.Razorpay) throw new Error("Checkout could not load. Check your internet.");

    const checkout = new Razorpay({
      key: data.keyId,
      amount: data.amount,
      currency: data.currency,
      name: "KRISHNA INFOTECH",
      description: "Digital services payment",
      order_id: data.orderId,
      prefill: { name: $("name").value },
      theme: { color: "#246bb0" },
      handler: async payment => {
        const verification = await fetch("/api/verify-payment", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payment)
        });
        const result = await verification.json();
        message.textContent = result.ok
          ? "Payment signature verified. Payment ID: " + payment.razorpay_payment_id
          : (result.error || "Verification failed");
      },
      modal: {
        ondismiss: () => {
          message.textContent = "Checkout closed. If your account was debited, check your Razorpay transaction status.";
        }
      }
    });
    checkout.on("payment.failed", event => {
      message.textContent = event.error?.description || "Payment failed";
    });
    checkout.open();
    message.textContent = "";
  } catch (error) {
    message.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});
