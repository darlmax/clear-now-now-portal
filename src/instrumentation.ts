import type { Instrumentation } from "next";

/** Server errors email the team (rate-limited) so a broken page or action is never silent. */
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  try {
    const message = err instanceof Error ? err.message : String(err);
    const digest = typeof err === "object" && err !== null && "digest" in err ? String((err as { digest: unknown }).digest) : "";
    console.error("[request error]", request.method, request.path, message, digest);
    const { alertOps } = await import("./lib/notify");
    await alertOps(`Portal error on ${request.method} ${request.path}`, `${message}\nDigest: ${digest}\nRoute: ${context.routePath} (${context.routeType})\nTime: ${new Date().toISOString()}`);
  } catch {
    // never let error reporting itself throw
  }
};
