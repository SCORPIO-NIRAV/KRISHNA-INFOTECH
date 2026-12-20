# KRISHNA INFOTECH — Digital Services website

## Before deployment
1. Configure the environment variables from .env.example in your hosting provider.
2. Use Razorpay TEST keys first. Keep RAZORPAY_KEY_SECRET server-side only.
3. Replace the placeholder business address and review every service description and policy so they accurately describe your real business.
4. Deploy to a public HTTPS URL. Hosting does not guarantee Razorpay approval.

## Run locally (Android Termux)
1. Install Node.js: pkg update && pkg install nodejs-lts
2. Extract the project ZIP and open Termux in that folder.
3. Run npm install
4. Copy .env.example to .env and edit it with your private values.
5. Run npm start and open http://127.0.0.1:3000

## Important payment notes
- Never commit .env or disclose your Razorpay Key Secret.
- The checkout requires internet.
- Payment records currently record successful signature verification. Before real production fulfillment, configure Razorpay webhooks and reconcile payment status with Razorpay's server-side API.
- The SQLite database may require persistent disk configuration on your hosting platform; free hosting storage may be temporary.
- This project provides a PWA-capable website, not a signed Android APK.
