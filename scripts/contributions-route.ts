import { GET } from "../api/contributions";
import { contributionsStub } from "./contributions-stub";

export async function contributionsResponse(req: Request): Promise<Response> {
  if (process.env.CONTRIBUTIONS_STUB === "1") {
    if (req.method !== "GET") {
      return Response.json(
        { error: "Method not allowed" },
        { status: 405, headers: { "Cache-Control": "no-store" } },
      );
    }
    return Response.json(contributionsStub(), {
      headers: { "Cache-Control": "no-store" },
    });
  }
  return GET(req);
}
