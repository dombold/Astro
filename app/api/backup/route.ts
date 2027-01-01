import { z } from "zod";
import { startBackup } from "@/lib/backup";
import { UserError, currentJob } from "@/lib/jobs";
import { getSession } from "@/lib/session";

/** Null: every shoot. */
const Body = z.object({ objectId: z.string().min(1).max(50).nullable() });

/** The running backup, or the last one. */
export async function GET() {
  if (!(await getSession())) return Response.json({ error: "Unauthorized" }, { status: 401 });
  return Response.json({ job: currentJob("backup") });
}

/** Starts copying shoots to the NAS in the background. */
export async function POST(req: Request) {
  if (!(await getSession())) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid shoot" }, { status: 400 });
  try {
    return Response.json({ job: await startBackup(parsed.data.objectId) }, { status: 202 });
  } catch (e) {
    if (e instanceof UserError) return Response.json({ error: e.message }, { status: 409 });
    throw e;
  }
}
