import assert from "node:assert/strict";
import { test } from "node:test";
import { eachDay } from "./dates";
import {
  capacityOn,
  fairnessIndex,
  gini,
  personLoad,
  proposeRebalance,
  recommend,
  spread,
  taskRisk,
  totals,
  type Holidays,
  type Person,
  type WorkItem,
} from "./engine";

// Monday 23 Nov 2026 .. Friday 4 Dec 2026
const MON = "2026-11-23";
const hol: Holidays = { all: new Set(["2026-11-26"]), byCentre: new Map([["kota", new Set(["2026-11-27"])]]) };
const person = (over: Partial<Person> = {}): Person => ({
  id: "p1",
  workHours: [8, 8, 8, 8, 8, 0, 0],
  centreId: "noida",
  leaves: [],
  ...over,
});
const task = (over: Partial<WorkItem> = {}): WorkItem => ({
  id: "t1",
  assigneeId: "p1",
  status: "TODO",
  priority: "MEDIUM",
  estimate: 16,
  logged: 0,
  start: null,
  due: "2026-11-25",
  skillIds: [],
  unitId: "u1",
  ...over,
});
const sum = (m: Map<string, number>) => [...m.values()].reduce((s, x) => s + x, 0);

test("capacity: weekday hours, weekends, holidays for all and per centre, leave", () => {
  assert.equal(capacityOn(person(), MON, hol), 8);
  assert.equal(capacityOn(person(), "2026-11-28", hol), 0); // Saturday
  assert.equal(capacityOn(person(), "2026-11-26", hol), 0); // holiday everywhere
  assert.equal(capacityOn(person(), "2026-11-27", hol), 8); // Kota-only holiday
  assert.equal(capacityOn(person({ centreId: "kota" }), "2026-11-27", hol), 0);
  const away = person({ leaves: [{ start: MON, end: MON, halfDay: false }, { start: "2026-11-24", end: "2026-11-24", halfDay: true }] });
  assert.equal(capacityOn(away, MON, hol), 0);
  assert.equal(capacityOn(away, "2026-11-24", hol), 4);
});

test("spread: remaining effort lands evenly on working days and always sums to what is left", () => {
  const s = spread(task({ logged: 4 }), person(), hol, MON); // 12h over Mon, Tue, Wed
  assert.deepEqual([...s.keys()], ["2026-11-23", "2026-11-24", "2026-11-25"]);
  assert.equal(sum(s), 12);
  assert.equal(s.get(MON), 4);
});

test("spread: a half day takes half as much; an overdue task lands on today", () => {
  const half = person({ leaves: [{ start: MON, end: MON, halfDay: true }] });
  const s = spread(task({ estimate: 10, due: "2026-11-24" }), half, hol, MON); // caps 4 and 8
  assert.ok(Math.abs(s.get(MON)! - 10 / 3) < 1e-9);
  const overdue = spread(task({ due: "2026-11-20" }), person(), hol, MON);
  assert.deepEqual([...overdue.entries()], [[MON, 16]]);
  assert.equal(spread(task({ status: "DONE" }), person(), hol, MON).size, 0);
});

test("load: past days use logged hours, today onwards uses the plan", () => {
  const days = eachDay("2026-11-23", "2026-11-25");
  const logged = new Map([["2026-11-23", 6], ["2026-11-24", 2]]);
  const loads = personLoad(person(), [task({ estimate: 12, due: "2026-11-25" })], logged, days, hol, "2026-11-24");
  assert.equal(loads[0].load, 6); // yesterday: logged
  assert.equal(loads[1].load, 6 + 2); // today: 12h over two days, plus what is already logged today
  assert.equal(loads[2].load, 6);
  assert.deepEqual(totals(loads), { capacity: 24, load: 20, pct: 83, free: 4, over: 0 });
});

test("risk: overdue, does not fit, no owner near the deadline, earlier work crowding it out, watch", () => {
  const p = person();
  assert.equal(taskRisk(task({ due: "2026-11-20" }), p, [], hol, MON).risk, "OVERDUE");
  const big = task({ estimate: 40, due: "2026-11-25" }); // 24h of capacity
  assert.equal(taskRisk(big, p, [big], hol, MON).risk, "AT_RISK");
  assert.equal(taskRisk(task({ assigneeId: null, due: "2026-11-25" }), undefined, [], hol, MON).risk, "AT_RISK");
  assert.equal(taskRisk(task({ assigneeId: null, due: "2026-12-04" }), undefined, [], hol, MON).risk, "OK");
  const snug = task({ estimate: 22, due: "2026-11-25" }); // 92% of 24h
  assert.equal(taskRisk(snug, p, [snug], hol, MON).risk, "WATCH");

  // 16h due Tuesday and 12h due Wednesday: the first fits (16h of capacity), the second cannot (28h against 24h).
  const first = task({ id: "a", estimate: 16, due: "2026-11-24" });
  const second = task({ id: "b", estimate: 12, due: "2026-11-25" });
  const later = task({ id: "c", estimate: 30, due: "2026-12-04" }); // due later, so it does not compete
  const all = [first, second, later];
  assert.equal(taskRisk(first, p, all, hol, MON).risk, "WATCH");
  const r = taskRisk(second, p, all, hol, MON);
  assert.equal(r.risk, "AT_RISK");
  assert.match(r.reason, /28h is due by then against 24h/);
  assert.equal(taskRisk(task({ estimate: 8, status: "BLOCKED" }), p, [], hol, MON).risk, "AT_RISK");
  const fine = task({ estimate: 8, due: "2026-11-25" });
  assert.equal(taskRisk(fine, p, [fine], hol, MON).risk, "OK");

  // Leave takes capacity away and is named; a due date months out is measured over its whole window.
  const away = person({ leaves: [{ start: "2026-11-24", end: "2026-11-25", halfDay: false }] });
  const hit = taskRisk(task({ estimate: 16 }), away, [], hol, MON);
  assert.equal(hit.risk, "AT_RISK");
  assert.match(hit.reason, /only 8h of capacity.*2 days of leave/);
  const far = task({ estimate: 100, due: "2027-02-26" });
  assert.equal(taskRisk(far, p, [far], hol, MON).risk, "OK");
});

test("recommend: free capacity and skill beat a busy expert; leave is called out", () => {
  const days = eachDay(MON, "2026-12-11");
  const busy = person({ id: "busy" });
  const free = person({ id: "free" });
  const away = person({ id: "away", leaves: [{ start: MON, end: "2026-11-25", halfDay: false }] });
  const load = (p: Person, ts: WorkItem[]) => personLoad(p, ts, new Map(), days, hol, MON);
  const recs = recommend(
    { estimate: 16, start: null, due: "2026-11-25", skillIds: ["sql"] },
    [
      { person: busy, loads: load(busy, [task({ id: "x", assigneeId: "busy", estimate: 24 })]), skills: new Map([["sql", 5]]), onTimeRate: 0.9 },
      { person: free, loads: load(free, []), skills: new Map([["sql", 4]]), onTimeRate: 0.8 },
      { person: away, loads: load(away, []), skills: new Map([["sql", 5]]), onTimeRate: 0.9 },
    ],
    hol,
    MON,
    new Map([["sql", "SQL"]]),
  );
  assert.equal(recs[0].personId, "free");
  assert.equal(recs[0].overBy, 0);
  assert.equal(sum(recs[0].added), 16);
  const b = recs.find((r) => r.personId === "busy")!;
  assert.equal(b.overBy, 16);
  assert.equal(b.pctAfter, 167);
  assert.ok(recs.find((r) => r.personId === "away")!.reasons.some((r) => r.includes("On leave 3 days")));
});

test("fairness: even teams score 1, lopsided teams score lower", () => {
  assert.equal(gini([50, 50, 50]), 0);
  assert.equal(fairnessIndex([80, 80, 80, 80]), 1);
  assert.ok(fairnessIndex([150, 20, 20, 20]) < 0.6);
});

test("rebalance: moves not-started work off the overloaded person to someone with room and the skill", () => {
  const days = eachDay(MON, "2026-12-04");
  const a = person({ id: "a" });
  const b = person({ id: "b" });
  const c = person({ id: "c" });
  const tasks = [
    task({ id: "t1", assigneeId: "a", estimate: 40, due: "2026-12-04", status: "IN_PROGRESS" }),
    task({ id: "t2", assigneeId: "a", estimate: 30, due: "2026-12-04", skillIds: ["sql"] }),
    task({ id: "t3", assigneeId: "a", estimate: 20, due: "2026-12-04", priority: "LOW" }),
  ];
  const moves = proposeRebalance(
    [
      { person: a, skills: new Map(), logged: new Map() },
      { person: b, skills: new Map([["sql", 4]]), logged: new Map() },
      { person: c, skills: new Map(), logged: new Map() },
    ],
    tasks,
    days,
    hol,
    MON,
  );
  assert.ok(moves.length >= 1);
  assert.ok(moves.every((m) => m.fromId === "a" && m.taskId !== "t1")); // in-progress work stays put
  assert.ok(moves.every((m) => m.toAfter <= 90));
  assert.equal(moves.find((m) => m.taskId === "t2")?.toId ?? "b", "b"); // only b has the skill
  assert.ok(moves[moves.length - 1].fromAfter < moves[0].fromBefore);

  // Work that falls after the window relieves nothing, so it is never proposed.
  const far = task({ id: "far", assigneeId: "a", estimate: 20, start: "2026-12-14", due: "2026-12-18" });
  const again = proposeRebalance(
    [
      { person: a, skills: new Map(), logged: new Map() },
      { person: c, skills: new Map(), logged: new Map() },
    ],
    [tasks[0], tasks[2], far],
    days,
    hol,
    MON,
  );
  assert.ok(again.every((m) => m.taskId !== "far" && m.fromAfter < m.fromBefore));
});
