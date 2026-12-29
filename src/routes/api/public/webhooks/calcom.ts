import { createFileRoute } from "@tanstack/react-router";
import { validCalSignature } from "@/lib/interview-booking-sync";

/**
 * Cal.com tells the portal a booking was made, moved or canceled. The notice is only a
 * verified trigger: the times themselves are re-read from Cal.com, never taken from the body.
 */
export const Route = createFileRoute("/api/public/webhooks/calcom")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["CALCOM_WEBHOOK_SECRET"];
        if (!secret) return new Response("Webhook not configured", { status: 503 });
        const raw = await request.text();
        if (!(await validCalSignature(raw, request.headers.get("x-cal-signature-256"), secret))) {
          return new Response("Invalid signature", { status: 401 });
        }
        try {
          const { syncCalBookings } = await import("@/lib/interview-booking-sync.server");
          await syncCalBookings();
        } catch (err) {
          console.error("[calcom webhook] sync failed", err);
          return new Response("Sync failed", { status: 500 });
        }
        return new Response("ok");
      },
    },
  },
});
