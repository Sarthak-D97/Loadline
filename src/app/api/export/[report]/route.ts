import { getMe } from "@/lib/auth";
import { addDays } from "@/lib/dates";
import { period, RUN, staffingWeeks, toCsv } from "@/lib/reports";
import { resolveUnit } from "@/lib/scope";

const refuse = (status: number, error: string) => Response.json({ error }, { status });

/** A report as CSV. Nobody exports outside their own scope. */
export async function GET(req: Request, { params }: { params: Promise<{ report: string }> }) {
  const me = await getMe();
  if (!me) return refuse(401, "Sign in to export reports.");
  const { report } = await params;
  if (!Object.hasOwn(RUN, report)) return refuse(404, `There is no report called "${report}".`);

  const q = new URL(req.url).searchParams;
  let span: { from: string; to: string } | null;
  let unitPath = "";
  if (report === "staffing") {
    if (!me.wide) return refuse(403, "Staffing cases are open to leadership, planners and admins only.");
    const weeks = staffingWeeks();
    span = { from: weeks[0], to: addDays(weeks[weeks.length - 1], 6) };
  } else {
    const scope = await resolveUnit(me, q.get("unit") ?? undefined);
    if (!scope) return refuse(403, "You do not run a unit, so there is nothing for you to export.");
    span = period(q.get("from"), q.get("to"));
    unitPath = scope.unit.path;
  }
  if (!span) return refuse(400, "Give from and to as YYYY-MM-DD, with from on or before to and at most 366 days apart.");

  const csv = toCsv(await RUN[report]({ unitPath, ...span, personId: q.get("person") ?? undefined }));
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="loadline-${report}-${span.from}-to-${span.to}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
