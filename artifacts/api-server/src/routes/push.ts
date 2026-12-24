import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, pushTokensTable } from "@workspace/db";
import { RegisterPushTokenBody, RemovePushTokenBody } from "@workspace/api-zod";
import { callerPhone, requireAuthIfEnabled } from "../middlewares/auth";

const router: IRouter = Router();

router.put("/me/push-token", requireAuthIfEnabled, async (req, res) => {
  const phone = callerPhone(req);
  if (!phone) {
    res.status(401).json({ message: "Sign in to get order alerts" });
    return;
  }
  const parsed = RegisterPushTokenBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: "Invalid push token" });
    return;
  }

  // A phone rings only for whoever signed in on it last.
  const values = { phone, updatedAt: new Date() };
  await db
    .insert(pushTokensTable)
    .values({ token: parsed.data.token, ...values })
    .onConflictDoUpdate({ target: pushTokensTable.token, set: values });
  res.status(204).end();
});

// Needs no sign-in, because it is called on logout. Only the phone itself
// knows its token.
router.delete("/me/push-token", async (req, res) => {
  const parsed = RemovePushTokenBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: "Invalid push token" });
    return;
  }
  await db.delete(pushTokensTable).where(eq(pushTokensTable.token, parsed.data.token));
  res.status(204).end();
});

export default router;
