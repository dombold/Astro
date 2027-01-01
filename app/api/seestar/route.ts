import { UserError } from "@/lib/jobs";
import { summariseSessions } from "@/lib/seestar";
import { getSession } from "@/lib/session";

/** The imaging sessions on the telescope. */
export async function GET() {
  if (!(await getSession())) return Response.json({ error: "Unauthorized" }, { status: 401 });
  try {
    return Response.json({ sessions: await summariseSessions() });
  } catch (e) {
    if (e instanceof UserError) return Response.json({ error: e.message }, { status: 503 });
    throw e;
  }
}
