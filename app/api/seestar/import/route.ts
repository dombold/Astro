import { z } from "zod";
import { UserError, currentJob } from "@/lib/jobs";
import { startImport } from "@/lib/seestar";
import { getSession } from "@/lib/session";

const Body = z.object({ key: z.string().min(1).max(300) });

/** The running import, or the last one. */
export async function GET() {
  if (!(await getSession())) return Response.json({ error: "Unauthorized" }, { status: 401 });
  return Response.json({ job: currentJob("import") });
}

/** Starts importing a session in the background. */
export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid session" }, { status: 400 });
  try {
    return Response.json({ job: startImport(parsed.data.key, session.userId) }, { status: 202 });
  } catch (e) {
    if (e instanceof UserError) return Response.json({ error: e.message }, { status: 409 });
    throw e;
  }
}
