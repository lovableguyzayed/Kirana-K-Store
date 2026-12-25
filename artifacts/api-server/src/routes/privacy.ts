import { Router, type IRouter } from "express";
import { supportEmail } from "../lib/supportEmail";

const router: IRouter = Router();

/**
 * The privacy policy, for the app and for the Play Store listing. Keep it true:
 * when the app starts to collect, store or share something else, change it here
 * and update the date.
 */
const LAST_UPDATED = "25 December 2026";

const page = (email: string | null) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Kirana Konnect: Privacy Policy</title>
<style>
  :root { color-scheme: light dark; }
  body { font: 17px/1.6 system-ui, sans-serif; max-width: 42rem; margin: 0 auto; padding: 24px 20px 64px; }
  h1 { font-size: 1.6rem; line-height: 1.25; margin-bottom: 0; }
  h2 { font-size: 1.2rem; margin-top: 2rem; }
  li { margin: 0.4rem 0; }
  a { color: #2e7d32; }
  @media (prefers-color-scheme: dark) { a { color: #81c784; } }
</style>
</head>
<body>
<h1>Kirana Konnect: Privacy Policy</h1>
<p>Last updated: ${LAST_UPDATED}</p>
<p>Kirana Konnect lets you order from kirana shops near you. This page says what we know about you, who sees it, and how to have it deleted.</p>

<h2>What we store on our server</h2>
<ul>
  <li><strong>Your mobile number.</strong> It identifies you and your orders.</li>
  <li><strong>Your orders:</strong> the items, amount, date and payment choice. For home delivery also your address and, if you shared your location, the distance from the shop. We use the location to work out that distance and do not store it.</li>
  <li><strong>If you register a shop:</strong> your name, the shop's name, address, location and opening hours, and its items.</li>
  <li><strong>A request to delete your account,</strong> until it has been carried out.</li>
</ul>

<h2>What stays on your phone</h2>
<ul>
  <li>Your saved addresses, and their location if you added it.</li>
  <li>Your cart, and a copy of your orders.</li>
</ul>
<p>Uninstalling the app removes these. If your phone makes backups, a copy may remain there.</p>

<h2>Location</h2>
<p>The app asks for your location to show shops near you, to check that a shop delivers to you, and to place a new shop on the map. It is used only while you have the app open. You can refuse and still type your address.</p>

<h2>Who sees your information</h2>
<ul>
  <li><strong>The shop you order from</strong> sees your mobile number, your order, and for home delivery your address and distance.</li>
  <li><strong>Everyone who uses the app</strong> can see a registered shop's name, address, location, opening hours, items and owner's name. The owner's mobile number is not shown.</li>
  <li><strong>Companies that run parts of the app for us:</strong> Render (server), Supabase (database and login) and Expo (app updates). The map comes from OpenFreeMap and unpkg. As with any website, these services receive your internet (IP) address, and the map service can tell which area you are looking at.</li>
</ul>
<p>We do not sell your information. The app has no advertising and no tracking.</p>

<h2>Payments</h2>
<p>You pay the shop directly, in cash or by UPI. We do not ask for or store card, bank or UPI details.</p>

<h2>How long we keep it</h2>
<p>We keep your orders and shop details until you ask us to delete them.</p>

<h2 id="delete">Delete your account</h2>
<p>In the app, tap <strong>Delete my account</strong>. Customers find it at the bottom of Profile, shopkeepers at the bottom of the Dashboard.${
  email
    ? ` If you no longer have the app, write to <a href="mailto:${email}?subject=Delete%20my%20account">${email}</a> and give your mobile number.`
    : ""
}</p>
<p>We contact you on that number first, to be sure that the request is yours. Within 30 days of your request we then:</p>
<ul>
  <li>remove your mobile number and address from your orders, also in our backup copies;</li>
  <li>remove your shop's details and items, if you have a shop.</li>
</ul>
<p>The shop keeps its record of what was ordered and the amount, without your number or address. A deleted shop's name stays in its customers' past orders. Orders that are still in progress have to be finished or cancelled first.</p>
${
  email
    ? `
<h2>Contact</h2>
<p>To see or correct what we store about you, or for any question or complaint about privacy, write to <a href="mailto:${email}">${email}</a>.</p>
`
    : ""
}
</body>
</html>
`;

router.get("/privacy", (_req, res) => {
  res.type("html").send(page(supportEmail()));
});

export default router;
