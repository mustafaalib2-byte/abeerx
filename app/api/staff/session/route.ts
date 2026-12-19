import { NextResponse } from "next/server";
import { PosError, requirePosUser } from "@/lib/posAi";

// Staff phone login check (from the Baker's website). The login itself is the staff member's
// own Firebase login (made in the POS Staff tab); this only confirms that the account is a
// staff account that is switched on (or the POS admin).

export async function GET() {
  // The Baker's website also had a separate website-admin cookie; ABEERX has none.
  return NextResponse.json({ admin: false }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
  const m = (req.headers.get("authorization") || "").match(/^Bearer\s+(.+)$/i);
  try {
    const u = await requirePosUser(m ? m[1].trim() : "");
    return NextResponse.json({ authed: true, name: u.name, owner: u.admin }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    await new Promise((r) => setTimeout(r, 800)); // slow down guessing
    const msg = e instanceof PosError ? e.message : "Log in again.";
    return NextResponse.json({ authed: false, error: `${msg}. Ask the owner if this keeps happening.` }, { status: 401 });
  }
}
