import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, deletionRequestsTable } from "@workspace/db";
import { GetDeletionRequestResponse } from "@workspace/api-zod";
import { callerPhone, requireAuthIfEnabled } from "../middlewares/auth";

const router: IRouter = Router();

// Asking does not delete anything by itself: until login is verified by SMS,
// anyone could ask in someone else's name. The request is checked with the
// person first, then carried out as described in DEPLOYMENT.md.

const findRequest = async (phone: string) => {
  const [request] = await db
    .select()
    .from(deletionRequestsTable)
    .where(eq(deletionRequestsTable.phone, phone))
    .limit(1);
  return GetDeletionRequestResponse.parse({ requestedAt: request?.requestedAt ?? null });
};

router
  .route("/me/deletion-request")
  .all(requireAuthIfEnabled, (req, res, next) => {
    const phone = callerPhone(req);
    if (!phone) {
      res.status(401).json({ message: "Sign in to manage your account" });
      return;
    }
    res.locals["phone"] = phone;
    next();
  })
  .get(async (_req, res) => {
    res.json(await findRequest(res.locals["phone"]));
  })
  .post(async (_req, res) => {
    // Asking again keeps the first date.
    await db
      .insert(deletionRequestsTable)
      .values({ phone: res.locals["phone"] })
      .onConflictDoNothing();
    res.json(await findRequest(res.locals["phone"]));
  })
  .delete(async (_req, res) => {
    await db
      .delete(deletionRequestsTable)
      .where(eq(deletionRequestsTable.phone, res.locals["phone"]));
    res.status(204).end();
  });

export default router;
