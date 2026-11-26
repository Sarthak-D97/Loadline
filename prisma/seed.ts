/**
 * Seeds the demonstration organization, "Meridian Learning". Everything here is synthetic.
 * Dates are relative to today (or LOADLINE_TODAY), so re-run before a demo: npm run db:reset
 */
import type { Prisma } from "@prisma/client";
import { db } from "../src/lib/db";
import { addDays, eachDay, fromDay, mondayOf, today as getToday, weekdayIdx, type Day } from "../src/lib/dates";
import { capacityOn, parseWorkHours, type Holidays, type Person } from "../src/lib/engine";
import { hashPassword } from "../src/lib/password";
import { syncAlerts } from "../src/lib/alerts";

const TODAY = getToday();
export const DEMO_PASSWORD = "loadline-demo";

/* ------------------------------ deterministic ------------------------------ */
let seed = 20261122;
const rnd = () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = <T>(a: readonly T[]): T => a[Math.floor(rnd() * a.length)];
const between = (lo: number, hi: number) => lo + rnd() * (hi - lo);
const int = (lo: number, hi: number) => Math.floor(between(lo, hi + 1));
const half = (n: number) => Math.round(n * 2) / 2;
const shuffle = <T>(a: T[]): T[] => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};
let n = 0;
const id = (p: string) => `${p}${(++n).toString(36).padStart(5, "0")}`;

/* --------------------------------- content -------------------------------- */
const SKILLS: Record<string, string[]> = {
  Technology: ["Node.js", "SQL", "React", "Python", "DevOps", "Android", "iOS", "QA Automation", "Data Analysis", "Machine Learning"],
  Content: ["Physics", "Chemistry", "Maths", "Biology", "Proofreading", "Script Writing", "Video Editing", "Motion Graphics", "Subtitling"],
  Operations: ["Scheduling", "Excel", "Vendor Management", "Student Counselling", "CRM", "Inventory"],
  Marketing: ["Performance Marketing", "SEO", "Copywriting", "Design"],
};

const TECH_VERBS = ["Fix", "Refactor", "Add tests for", "Document", "Load-test", "Add monitoring to", "Ship", "Review"];
const CONTENT_VERBS = ["Draft", "Review", "Proofread", "Update", "Format", "Finalise", "Revise", "Fact-check"];
const OPS_VERBS = ["Prepare", "Reconcile", "Follow up on", "Audit", "Update", "Close out", "Publish", "Review"];

interface Kind {
  skills: string[];
  verbs: string[];
  objects: string[];
}
const KINDS: Record<string, Kind> = {
  platform: {
    skills: ["Node.js", "SQL", "React", "Python", "DevOps"],
    verbs: TECH_VERBS,
    objects: ["payment webhooks", "the OTP endpoint", "enrolment API v2", "attendance sync", "lecture CDN failover", "the refund audit log", "doubt-chat sockets", "the coupon engine", "the batch transfer API", "search indexing", "recordings storage lifecycle", "centre admin permissions", "the result publishing job", "the notification service", "the fee reminder scheduler", "login rate limits"],
  },
  mobile: {
    skills: ["Android", "iOS", "React", "QA Automation"],
    verbs: TECH_VERBS,
    objects: ["offline downloads", "the v5 home screen", "push deep links", "video seek on low memory", "the DPP submission flow", "dark mode on tests", "doubt camera capture", "the attendance QR scanner", "the schedule widget", "app start-up time", "in-app purchases", "tablet layouts", "the notes reader", "live class chat"],
  },
  data: {
    skills: ["SQL", "Python", "Data Analysis", "Machine Learning"],
    verbs: ["Build", "Refresh", "Validate", "Document", "Automate", "Review", "Fix", "Extend"],
    objects: ["the enrolment dashboard", "the churn model", "the centre revenue cube", "the lecture completion funnel", "the attendance anomaly report", "the doubt SLA report", "the faculty rating pipeline", "the test percentile job", "marketing attribution", "CRM data quality checks", "the batch health scorecard", "the scholarship test analysis", "the weekly leadership pack", "cohort retention tables"],
  },
  ai: {
    skills: ["Python", "Machine Learning", "Data Analysis", "Node.js"],
    verbs: ["Prototype", "Evaluate", "Tune", "Ship", "Document", "Fix", "Benchmark", "Review"],
    objects: ["doubt auto-tagging", "the practice recommender", "answer-sheet OCR", "lecture summaries", "weak-topic detection", "question similarity search", "the study planner", "the revision reminders model", "hinting for DPPs", "the embedding refresh job", "the evaluation harness", "prompt safety checks", "multilingual doubt replies", "speech-to-text for lectures"],
  },
  qa: {
    skills: ["QA Automation", "SQL", "Android", "iOS"],
    verbs: ["Automate", "Run", "Extend", "Stabilise", "Report on", "Review", "Triage bugs from", "Sign off"],
    objects: ["the payments regression suite", "login flows", "test-series checkout", "the Android release build", "the iOS release build", "the live class load test", "doubt chat", "offline mode", "API contract tests", "the accessibility pass", "tablet smoke tests", "refund flows", "the admin console", "notification delivery"],
  },
  physics: {
    skills: ["Physics", "Maths", "Proofreading", "Script Writing"],
    verbs: CONTENT_VERBS,
    objects: ["Rotational motion DPP set", "Electrostatics lecture notes", "JEE Advanced mock paper 3", "Modern physics formula sheet", "Kinematics video scripts", "Module 7 error list", "Optics previous-year compilation", "Thermodynamics doubt bank", "Waves chapter test", "NEET physics short notes", "Current electricity worksheets", "Magnetism solved examples", "Gravitation revision deck", "Units and dimensions quiz"],
  },
  chemistry: {
    skills: ["Chemistry", "Biology", "Proofreading", "Script Writing"],
    verbs: CONTENT_VERBS,
    objects: ["Organic reaction maps", "Chemical bonding lecture notes", "NEET mock paper 5", "Periodic table mnemonics sheet", "Electrochemistry DPP set", "Module 4 error list", "Coordination compounds compilation", "Biomolecules short notes", "Equilibrium chapter test", "Named reactions flashcards", "Stoichiometry worksheets", "Thermochemistry solved examples", "Polymers revision deck", "Solutions quiz"],
  },
  video: {
    skills: ["Video Editing", "Motion Graphics", "Script Writing", "Design"],
    verbs: ["Plan", "Script", "Edit", "Review", "Deliver", "Revise", "Schedule", "Brief"],
    objects: ["Organic chemistry L12", "the winter batch intro film", "the orbital shapes animation", "the Studio B lighting plan", "the topper interview series", "physics L30 to L36", "the scholarship test promo", "the lecture thumbnails set", "faculty showreels", "the Kota centre walkthrough", "doubt-solving shorts", "the pendulum lab demo", "the exam-day tips series", "the annual day film"],
  },
  post: {
    skills: ["Video Editing", "Motion Graphics", "Subtitling"],
    verbs: ["Finish", "Check", "Deliver", "Fix", "Prepare", "Review", "Render", "Organise"],
    objects: ["Hindi subtitles for L20 to L30", "audio clean-up for physics L31", "end cards for the winter batch", "captions for shorts", "the lower-thirds pack", "the music licence list", "the raw footage archive", "master files for the app", "chapter markers", "thumbnail templates", "the transitions pack", "voice-over sync for demos"],
  },
  scheduling: {
    skills: ["Scheduling", "Excel", "Vendor Management"],
    verbs: OPS_VERBS,
    objects: ["the winter batch timetable", "faculty clashes for week 48", "room allocation for the test series", "the December substitute roster", "the holiday reschedule plan", "the droppers batch calendar", "the lab slot plan", "weekend doubt-class slots", "the PTM calendar", "the exam-hall seating plan", "the faculty travel plan", "the revision-week timetable", "the new-batch onboarding schedule", "the studio booking sheet"],
  },
  support: {
    skills: ["Student Counselling", "Excel", "CRM"],
    verbs: OPS_VERBS,
    objects: ["the refund queue", "fee-reminder call-backs", "the week 47 escalations", "help-centre articles", "batch transfer requests", "the hostel complaints log", "scholarship queries", "the app-rating replies", "the parent WhatsApp broadcast", "the missed-call backlog", "tablet replacement tickets", "the feedback survey", "delayed-material complaints", "the admission enquiries backlog"],
  },
  logistics: {
    skills: ["Inventory", "Vendor Management", "Excel"],
    verbs: OPS_VERBS,
    objects: ["Phase 2 study-material dispatch", "the courier vendor invoices", "the module inventory count", "tablet distribution for Kota", "the returns pile", "the print order for mock papers", "the kit and T-shirt order", "the warehouse rack labels", "the Patna dispatch manifest", "the damaged-stock write-off", "the vendor rate card", "the lab equipment order", "the lanyards order", "the pin-code serviceability list"],
  },
  pmo: {
    skills: ["Excel", "Data Analysis", "Vendor Management", "Scheduling"],
    verbs: OPS_VERBS,
    objects: ["the monthly ops review deck", "the Q4 headcount plan", "vendor contract renewals", "the centre launch checklist", "the budget variance report", "the risk register", "the leadership offsite agenda", "the policy handbook", "the compliance calendar", "the SLA scorecard", "the procurement tracker", "the attrition analysis", "the seating plan for the new floor", "the audit action items"],
  },
  growth: {
    skills: ["Performance Marketing", "SEO", "Copywriting", "Data Analysis"],
    verbs: ["Launch", "Analyse", "Brief", "Optimise", "Draft", "Review", "Report on", "Plan"],
    objects: ["the scholarship test campaign", "the droppers batch landing page", "referral programme emails", "YouTube ad creatives round 3", "the Diwali offer wrap-up", "organic search pages for NEET", "the webinar funnel", "the app-install campaign", "lead scoring rules", "the alumni referral drive", "the Kota hoarding plan", "the influencer shortlist", "the WhatsApp nurture flow", "the results-day campaign"],
  },
  brand: {
    skills: ["Design", "Copywriting", "Video Editing"],
    verbs: ["Design", "Brief", "Review", "Finalise", "Revise", "Plan", "Get approval for", "Deliver"],
    objects: ["the topper stories shoot", "the centre signage refresh", "the annual report", "the brand guidelines update", "classroom posters", "the prospectus", "social templates for results", "the merchandise range", "the faculty portraits", "the website imagery", "the hoarding artwork", "the admission kit", "the newsletter template", "the event backdrop"],
  },
  faculty: {
    skills: ["Scheduling", "Student Counselling", "Excel"],
    verbs: OPS_VERBS,
    objects: ["the December faculty roster", "the syllabus coverage tracker", "the PTM plan", "lecture feedback follow-ups", "the substitute teacher pool", "faculty onboarding for the new batch", "the remedial class list", "the attendance defaulters list", "the mentoring plan for weak students", "faculty appraisal inputs", "the guest lecture series", "the doubt-class rota", "the unit-test calendar", "the parent circular"],
  },
  tests: {
    skills: ["Physics", "Chemistry", "Maths", "Proofreading", "Excel"],
    verbs: ["Prepare", "Review", "Finalise", "Check", "Publish", "Follow up on", "Close out", "Update"],
    objects: ["the mock test 7 paper", "the OMR scanning backlog", "the result analysis report", "question bank tagging", "the answer-key challenges", "the invigilator list", "the rank list", "the paper printing order", "the scholarship test paper", "the error log for test 6", "the percentile calculator", "topic-wise analysis sheets", "the re-test list", "the test-day checklist"],
  },
  front: {
    skills: ["Student Counselling", "CRM", "Excel"],
    verbs: OPS_VERBS,
    objects: ["the admission desk rota", "walk-in follow-ups", "fee receipt reconciliation", "ID card printing", "the enquiry register", "counselling slots", "the visitor log", "cash deposit slips", "the brochure stock", "demo-class invites", "the pending documents list", "instalment reminders", "batch-change forms", "the lost-and-found log"],
  },
  facilities: {
    skills: ["Vendor Management", "Inventory"],
    verbs: ["Arrange", "Schedule", "Review", "Close out", "Follow up on", "Get quotes for", "Inspect", "Sign off"],
    objects: ["classroom AC servicing", "the projector in Hall 3", "the fire drill", "hostel tie-up renewals", "the water purifier contract", "the generator service", "the security roster", "the parking plan", "the housekeeping audit", "the furniture order", "the CCTV coverage check", "the electrical safety inspection", "washroom repairs", "library shelving"],
  },
  doubt: {
    skills: ["Physics", "Chemistry", "Maths", "Student Counselling"],
    verbs: ["Prepare", "Review", "Update", "Audit", "Publish", "Follow up on", "Close out", "Plan"],
    objects: ["the evening doubt-desk roster", "the physics doubt backlog", "the chemistry doubt backlog", "the maths doubt backlog", "the common-doubts handout", "weekend doubt marathons", "the doubt-quality audit", "the mentor allocation", "recorded doubt solutions", "the top-50 doubts list", "NEET biology doubts", "doubt-desk feedback forms", "the solver training session", "the escalated doubts list"],
  },
};

interface TeamDef { code: string; name: string; kind: string; size: number; busy?: number; sub?: TeamDef[] }
interface DeptDef { code: string; name: string; head: string; headTitle: string; projects: [string, string][]; teams: TeamDef[] }
interface CentreDef { code: string; name: string; head: string; depts: DeptDef[] }

const ORG: CentreDef[] = [
  {
    code: "NOI", name: "Noida HQ", head: "Sunita Bhatt",
    depts: [
      { code: "NOI-OPS", name: "Operations", head: "Anil Saxena", headTitle: "Head of Operations", projects: [["WBL", "Winter Batch Launch"], ["RFT", "Refund Turnaround"]],
        teams: [
          { code: "SCH", name: "Scheduling", kind: "scheduling", size: 6 },
          { code: "SUP", name: "Student Support", kind: "support", size: 7, busy: 1.02 },
          { code: "LOG", name: "Logistics", kind: "logistics", size: 5 },
          { code: "PMO", name: "Programme Office", kind: "pmo", size: 3 },
        ] },
      { code: "NOI-CON", name: "Content", head: "Farida Khan", headTitle: "Head of Content", projects: [["LLR", "Lecture Library Refresh"], ["J27", "JEE 2027 Material"]],
        teams: [
          { code: "PHY", name: "Physics Content", kind: "physics", size: 6 },
          { code: "CHE", name: "Chemistry Content", kind: "chemistry", size: 5 },
          { code: "VID", name: "Video Production", kind: "video", size: 5, busy: 1.16, sub: [{ code: "VPP", name: "Post-production", kind: "post", size: 4, busy: 1.12 }] },
        ] },
      { code: "NOI-TEC", name: "Technology", head: "Rohan Kapoor", headTitle: "Director of Engineering", projects: [["APP5", "App v5"], ["PAY", "Payments Reliability"], ["LDP", "Leadership Data Pack"]],
        teams: [
          { code: "PLT", name: "Platform", kind: "platform", size: 7 },
          { code: "MOB", name: "Mobile", kind: "mobile", size: 6 },
          { code: "DAT", name: "Data", kind: "data", size: 5 },
        ] },
      { code: "NOI-MKT", name: "Marketing", head: "Tara Malhotra", headTitle: "Head of Marketing", projects: [["SCH27", "Scholarship Test 2027"], ["BRF", "Brand Refresh"]],
        teams: [
          { code: "GRW", name: "Growth", kind: "growth", size: 5 },
          { code: "BRD", name: "Brand", kind: "brand", size: 4, busy: 0.78 },
        ] },
    ],
  },
  {
    code: "KOT", name: "Kota Centre", head: "Rajesh Sharma",
    depts: [
      { code: "KOT-ACA", name: "Academics", head: "Lalitha Pillai", headTitle: "Academic Head", projects: [["KTS", "Kota Test Series"]],
        teams: [
          { code: "KFC", name: "Faculty Coordination", kind: "faculty", size: 5 },
          { code: "KTS", name: "Test Series", kind: "tests", size: 6, busy: 1.06 },
        ] },
      { code: "KOT-OPS", name: "Centre Operations", head: "Gurpreet Gill", headTitle: "Centre Operations Manager", projects: [["KCE", "Kota Centre Expansion"]],
        teams: [
          { code: "KFO", name: "Front Office", kind: "front", size: 5, busy: 0.8 },
          { code: "KFM", name: "Facilities", kind: "facilities", size: 4 },
        ] },
    ],
  },
  {
    code: "PAT", name: "Patna Centre", head: "Deepak Sinha",
    depts: [
      { code: "PAT-ACA", name: "Academics", head: "Shabnam Sheikh", headTitle: "Academic Head", projects: [["PDD", "Patna Doubt Desk"]],
        teams: [
          { code: "PFC", name: "Faculty Coordination", kind: "faculty", size: 4 },
          { code: "PDS", name: "Doubt Solving", kind: "doubt", size: 5 },
        ] },
      { code: "PAT-OPS", name: "Centre Operations", head: "Manoj Tiwari", headTitle: "Centre Operations Manager", projects: [["PAD", "Patna Admissions Drive"]],
        teams: [{ code: "PFO", name: "Front Office", kind: "front", size: 5, busy: 0.74 }] },
    ],
  },
  {
    code: "BLR", name: "Bengaluru Hub", head: "Kavitha Reddy",
    depts: [
      { code: "BLR-TEC", name: "Technology", head: "Joseph Thomas", headTitle: "Engineering Manager", projects: [["DEN", "Doubt Engine"], ["RQL", "Release Quality"]],
        teams: [
          { code: "AIP", name: "AI and Personalisation", kind: "ai", size: 6 },
          { code: "QAT", name: "Quality Engineering", kind: "qa", size: 5, busy: 0.82 },
        ] },
    ],
  },
];

const FIRST = ["Aarav", "Aditi", "Akash", "Ananya", "Anika", "Bhavna", "Chirag", "Deepa", "Dev", "Divya", "Esha", "Farhan", "Gauri", "Harsh", "Ishaan", "Jaya", "Kavya", "Kiran", "Lakshmi", "Manish", "Mohit", "Naveen", "Neha", "Nikhil", "Nisha", "Omkar", "Pooja", "Pranav", "Priya", "Rahul", "Rajat", "Rhea", "Ritu", "Sakshi", "Sameer", "Sana", "Sanjay", "Shreya", "Siddharth", "Sneha", "Tarun", "Uma", "Varun", "Vidya", "Vikas", "Yash", "Zoya", "Imran", "Maria", "Harleen", "Tenzin", "Aditya", "Bhuvan", "Charu", "Dhruv", "Ekta", "Gaurav", "Hina", "Jatin", "Komal"];
const LAST = ["Agarwal", "Bansal", "Chatterjee", "Chaudhary", "Das", "Desai", "D'Souza", "Fernandes", "Ghosh", "Gupta", "Jain", "Kulkarni", "Kumar", "Mehta", "Mishra", "Naidu", "Patel", "Rao", "Verma", "Yadav", "Singh", "Bose", "Iyer", "Menon", "Pandey", "Sethi", "Dutta", "Nambiar", "Chopra", "Arora"];
const usedNames = new Set<string>();
function name(): string {
  for (;;) {
    const v = `${pick(FIRST)} ${pick(LAST)}`;
    if (!usedNames.has(v)) {
      usedNames.add(v);
      return v;
    }
  }
}
const email = (full: string) => `${full.toLowerCase().replace(/[^a-z ]/g, "").replace(/ +/g, ".")}@meridian.demo`;

/* ---------------------------------- build --------------------------------- */
interface U { id: string; name: string; role: string; title: string; centreId: string; managerId: string | null; busy: number; reliability: number; workHours: string }
interface T { def: TeamDef; id: string; deptId: string; deptCode: string; centreId: string; leadId: string; memberIds: string[]; kind: Kind; titles: string[]; seq: number }

const units: Prisma.OrgUnitCreateManyInput[] = [];
const users: U[] = [];
const memberships: Prisma.MembershipCreateManyInput[] = [];
const userSkills: Prisma.UserSkillCreateManyInput[] = [];
const teams: T[] = [];
const skillId = new Map<string, string>();
const skillOf = new Map<string, Map<string, number>>(); // userId -> skillId -> level

function addUser(full: string, role: string, title: string, centreId: string, managerId: string | null, busy = 0.9): U {
  usedNames.add(full);
  const u: U = { id: id("u"), name: full, role, title, centreId, managerId, busy, reliability: between(0.62, 0.97), workHours: "8,8,8,8,8,0,0" };
  users.push(u);
  return u;
}
function giveSkills(u: U, pool: string[], lead = false) {
  const mine = skillOf.get(u.id) ?? skillOf.set(u.id, new Map()).get(u.id)!;
  for (const s of shuffle(pool).slice(0, Math.min(pool.length, int(2, 4)))) {
    const sid = skillId.get(s)!;
    if (mine.has(sid)) continue;
    const level = Math.min(5, int(2, 5) + (lead ? 1 : 0));
    mine.set(sid, level);
    userSkills.push({ userId: u.id, skillId: sid, level });
  }
}

const TITLES: Record<string, string[]> = {
  platform: ["Backend Engineer", "Senior Backend Engineer", "Full-stack Engineer"],
  mobile: ["Android Engineer", "iOS Engineer", "Mobile Engineer"],
  data: ["Data Analyst", "Data Engineer", "Analytics Engineer"],
  ai: ["ML Engineer", "Applied Scientist", "Data Scientist"],
  qa: ["QA Engineer", "SDET"],
  physics: ["Physics Content Developer", "Subject Matter Expert"],
  chemistry: ["Chemistry Content Developer", "Subject Matter Expert"],
  video: ["Video Producer", "Editor", "Motion Designer"],
  post: ["Post-production Editor", "Subtitler"],
  scheduling: ["Scheduling Executive", "Timetable Coordinator"],
  support: ["Support Executive", "Senior Support Executive"],
  logistics: ["Logistics Executive", "Inventory Coordinator"],
  pmo: ["Programme Analyst"],
  growth: ["Growth Marketer", "Performance Marketer", "SEO Specialist"],
  brand: ["Brand Designer", "Copywriter"],
  faculty: ["Faculty Coordinator"],
  tests: ["Test Series Coordinator", "Paper Setter"],
  front: ["Front Office Executive", "Admission Counsellor"],
  facilities: ["Facilities Executive"],
  doubt: ["Doubt Solver", "Academic Mentor"],
};

async function main() {
  console.log(`Seeding Meridian Learning, anchored on ${TODAY}`);
  // Order matters: children before parents.
  await db.$transaction([
    db.notification.deleteMany(), db.auditLog.deleteMany(), db.resourceRequest.deleteMany(), db.timesheet.deleteMany(),
    db.timeEntry.deleteMany(), db.taskEvent.deleteMany(), db.taskSkill.deleteMany(), db.task.deleteMany(), db.project.deleteMany(),
    db.leave.deleteMany(), db.holiday.deleteMany(), db.userSkill.deleteMany(), db.skill.deleteMany(), db.membership.deleteMany(),
    db.orgUnit.updateMany({ data: { headId: null, parentId: null } }), db.user.updateMany({ data: { managerId: null, centreId: null } }),
    db.orgUnit.deleteMany(), db.user.deleteMany(), db.setting.deleteMany(),
  ]);

  /* skills */
  const skillRows = Object.entries(SKILLS).flatMap(([category, names]) => names.map((nm) => ({ id: id("s"), name: nm, category })));
  for (const s of skillRows) skillId.set(s.name, s.id);

  /* org tree and people */
  const root = { id: id("o"), code: "MER", name: "Meridian Learning", type: "ORG", parentId: null as string | null, path: "", headId: null as string | null };
  root.path = `/${root.id}/`;
  units.push(root);

  const coo = addUser("Vikram Rao", "EXECUTIVE", "Chief Operating Officer", "", null);
  const cpo = addUser("Leela Krishnan", "EXECUTIVE", "Chief People Officer", "", null);
  root.headId = coo.id;

  const deptProjects: { deptId: string; code: string; name: string; ownerId: string }[] = [];
  const centreIds: Record<string, string> = {};

  for (const c of ORG) {
    const centre = { id: id("o"), code: c.code, name: c.name, type: "CENTRE", parentId: root.id, path: "", headId: null as string | null };
    centre.path = `${root.path}${centre.id}/`;
    units.push(centre);
    centreIds[c.code] = centre.id;
    const director = addUser(c.head, "MANAGER", "Centre Director", centre.id, coo.id);
    centre.headId = director.id;

    for (const d of c.depts) {
      const dept = { id: id("o"), code: d.code, name: d.name, type: "DEPARTMENT", parentId: centre.id, path: "", headId: null as string | null };
      dept.path = `${centre.path}${dept.id}/`;
      units.push(dept);
      const mgr = addUser(d.head, "MANAGER", d.headTitle, centre.id, director.id);
      dept.headId = mgr.id;
      for (const [code, nm] of d.projects) deptProjects.push({ deptId: dept.id, code, name: nm, ownerId: mgr.id });

      const addTeam = (t: TeamDef, parent: { id: string; path: string }, bossId: string) => {
        const unit = { id: id("o"), code: t.code, name: t.name, type: "TEAM", parentId: parent.id, path: "", headId: null as string | null };
        unit.path = `${parent.path}${unit.id}/`;
        units.push(unit);
        const kind = KINDS[t.kind];
        const fixedLead: Record<string, string> = { PLT: "Meera Joshi", PMO: "Nandini Iyer" };
        const lead = addUser(fixedLead[t.code] ?? name(), t.code === "PMO" ? "PLANNER" : "LEAD", t.code === "PMO" ? "Resource Planning Lead" : `${t.name} Lead`, centre.id, bossId, (t.busy ?? 0.9) * 0.95);
        unit.headId = lead.id;
        memberships.push({ id: id("m"), userId: lead.id, unitId: unit.id, share: 100 });
        giveSkills(lead, kind.skills, true);
        const team: T = { def: t, id: unit.id, deptId: dept.id, deptCode: d.code, centreId: centre.id, leadId: lead.id, memberIds: [lead.id], kind, seq: 100, titles: [...shuffle([": phase 2", ": second pass", ": December batch"].flatMap((x) => kind.verbs.flatMap((v) => kind.objects.map((o) => `${v} ${o}${x}`)))), ...shuffle(kind.verbs.flatMap((v) => kind.objects.map((o) => `${v} ${o}`)))] };
        const fixed: Record<string, string[]> = { PLT: ["Arjun Nair", "Kabir Shah", "Tanvi Reddy", "Sahil Khan"], PMO: ["Asha Menon", "Imran Sheikh"] };
        for (let i = 0; i < t.size - 1; i++) {
          const full = fixed[t.code]?.[i] ?? name();
          const role = full === "Asha Menon" ? "ADMIN" : full === "Imran Sheikh" ? "PLANNER" : "EMPLOYEE";
          const title = full === "Asha Menon" ? "Systems Administrator" : full === "Imran Sheikh" ? "Resource Planner" : pick(TITLES[t.kind]);
          const u = addUser(full, role, title, centre.id, lead.id, (t.busy ?? 0.9) * between(0.86, 1.1));
          memberships.push({ id: id("m"), userId: u.id, unitId: unit.id, share: 100 });
          giveSkills(u, kind.skills);
          team.memberIds.push(u.id);
        }
        teams.push(team);
        for (const s of t.sub ?? []) addTeam(s, unit, lead.id);
      };
      for (const t of d.teams) addTeam(t, dept, mgr.id);
    }
  }
  coo.centreId = cpo.centreId = centreIds.NOI;

  // A few part-timers and a six-day week, so capacity is not uniform.
  const employees = users.filter((u) => u.role === "EMPLOYEE");
  for (const u of shuffle(employees).slice(0, 5)) u.workHours = "6,6,6,6,6,0,0";
  for (const t of teams.filter((x) => x.def.kind === "front" || x.def.kind === "facilities")) {
    for (const uid of t.memberIds) users.find((u) => u.id === uid)!.workHours = "8,8,8,8,8,4,0";
  }

  // Matrix: some people give part of their week to a second team.
  // The demo personas and their set pieces: kept out of the random leave, overdue and matrix draws.
  const fixedNames = new Set(["Arjun Nair", "Kabir Shah", "Tanvi Reddy", "Sahil Khan", "Asha Menon", "Imran Sheikh", "Meera Joshi", "Nandini Iyer", "Rohan Kapoor"]);
  const matrix: [string, string][] = [["DAT", "GRW"], ["DAT", "PMO"], ["QAT", "MOB"], ["QAT", "PLT"], ["AIP", "DAT"], ["VPP", "BRD"], ["PHY", "KTS"], ["CHE", "KTS"], ["SCH", "KFC"], ["SUP", "PFO"], ["BRD", "GRW"], ["PDS", "PHY"], ["MOB", "AIP"], ["LOG", "KFM"]];
  for (const [from, to] of matrix) {
    const src = teams.find((t) => t.def.code === from)!;
    const dst = teams.find((t) => t.def.code === to)!;
    const uid = src.memberIds.slice(1).find((m) => !fixedNames.has(users.find((u) => u.id === m)!.name) && memberships.filter((x) => x.userId === m).length === 1);
    if (!uid) continue;
    const share = pick([30, 40, 50]);
    memberships.find((m) => m.userId === uid && m.unitId === src.id)!.share = 100 - share;
    memberships.push({ id: id("m"), userId: uid, unitId: dst.id, share });
    dst.memberIds.push(uid);
    giveSkills(users.find((u) => u.id === uid)!, dst.kind.skills.slice(0, 2));
  }

  /* holidays */
  const holidays: Prisma.HolidayCreateManyInput[] = [
    { date: fromDay("2026-10-02"), name: "Gandhi Jayanti" },
    { date: fromDay("2026-10-20"), name: "Dussehra" },
    { date: fromDay("2026-11-09"), name: "Diwali (observed)" },
    { date: fromDay("2026-11-24"), name: "Guru Nanak Jayanti" },
    { date: fromDay("2026-12-25"), name: "Christmas" },
    { date: fromDay("2027-01-01"), name: "New Year's Day" },
    { date: fromDay("2027-01-26"), name: "Republic Day" },
    { date: fromDay("2026-11-27"), name: "Centre maintenance shutdown", centreId: centreIds.KOT },
    { date: fromDay("2026-12-04"), name: "Bengaluru hub offsite", centreId: centreIds.BLR },
  ];
  const hol: Holidays = { all: new Set(), byCentre: new Map() };
  for (const h of holidays) {
    const d = (h.date as Date).toISOString().slice(0, 10);
    if (!h.centreId) hol.all.add(d);
    else (hol.byCentre.get(h.centreId) ?? hol.byCentre.set(h.centreId, new Set()).get(h.centreId)!).add(d);
  }

  /* leave */
  const byName = (full: string) => users.find((u) => u.name === full)!;
  const meera = byName("Meera Joshi"), arjun = byName("Arjun Nair"), kabir = byName("Kabir Shah"), tanvi = byName("Tanvi Reddy"), sahil = byName("Sahil Khan");
  const leaves: Prisma.LeaveCreateManyInput[] = [];
  const workers = users.filter((u) => memberships.some((m) => m.userId === u.id));
  const nextWorkday = (d: Day) => { let x = d; while (weekdayIdx(x) >= 5 || hol.all.has(x)) x = addDays(x, 1); return x; };
  const thisMon = mondayOf(TODAY);
  const nextMon = addDays(thisMon, 7);
  const leave = (u: U, start: Day, end: Day, status: string, type = "CASUAL", reason = "", halfDay = false) =>
    leaves.push({ id: id("l"), userId: u.id, type, startDate: fromDay(start), endDate: fromDay(end), halfDay, reason, status, approverId: status === "PENDING" ? null : u.managerId, decidedAt: status === "PENDING" ? null : fromDay(addDays(start, -5)), createdAt: fromDay(addDays(TODAY, -int(2, 9))) });

  leave(sahil, addDays(nextMon, 2), addDays(nextMon, 4), "APPROVED", "EARNED", "Family wedding in Jaipur");
  leave(arjun, addDays(nextMon, 9), addDays(nextMon, 9), "PENDING", "CASUAL", "Passport appointment");
  leave(tanvi, addDays(nextMon, 3), addDays(nextMon, 3), "PENDING", "CASUAL", "Moving house", true);
  for (const u of shuffle(workers.filter((w) => !fixedNames.has(w.name) && w.id !== meera.id)).slice(0, 26)) {
    const r = rnd();
    if (r < 0.45) { const s = nextWorkday(addDays(TODAY, int(1, 12))); leave(u, s, addDays(s, int(0, 2)), "APPROVED", pick(["CASUAL", "EARNED", "SICK"]), pick(["Personal work", "Out of station", "Medical appointment", "Family function"])); }
    else if (r < 0.7) { const s = nextWorkday(addDays(TODAY, int(3, 16))); leave(u, s, addDays(s, int(0, 1)), "PENDING", pick(["CASUAL", "EARNED"]), pick(["Travelling home", "Personal work", "Bank and paperwork", "Child's school event"])); }
    else { const s = nextWorkday(addDays(TODAY, -int(6, 34))); leave(u, s, addDays(s, int(0, 1)), "APPROVED", pick(["SICK", "CASUAL"]), pick(["Fever", "Personal work", "Out of station"])); }
  }

  const persons = new Map<string, Person>(users.map((u) => [u.id, {
    id: u.id, workHours: parseWorkHours(u.workHours), centreId: u.centreId,
    leaves: leaves.filter((l) => l.userId === u.id && l.status === "APPROVED").map((l) => ({ start: (l.startDate as Date).toISOString().slice(0, 10), end: (l.endDate as Date).toISOString().slice(0, 10), halfDay: !!l.halfDay })),
  }]));

  /* projects */
  const projects = deptProjects.map((p, i) => ({ id: id("p"), code: p.code, name: p.name, description: "", status: "ACTIVE", unitId: p.deptId, ownerId: p.ownerId, startDate: fromDay(addDays(TODAY, -int(30, 70))), dueDate: fromDay(addDays(TODAY, p.code === "PAY" ? 7 : int(12, 60) + (i % 3) * 5)), createdAt: fromDay(addDays(TODAY, -75)) }));
  const projectsOf = (deptId: string) => projects.filter((p) => p.unitId === deptId);

  /* tasks, history, time */
  const tasks: Prisma.TaskCreateManyInput[] = [];
  const taskSkills: Prisma.TaskSkillCreateManyInput[] = [];
  const events: Prisma.TaskEventCreateManyInput[] = [];
  const entries: Prisma.TimeEntryCreateManyInput[] = [];
  const OVERRIDES = ["Has the context from the last release", "The recommended person is covering support this week", "Wants exposure to this area", "Stakeholder asked for the same owner", "Pairing with a new joiner on this one"];
  const teamsOf = (uid: string) => memberships.filter((m) => m.userId === uid).map((m) => ({ team: teams.find((t) => t.id === m.unitId)!, share: m.share ?? 100 }));
  const teamFor = (uid: string) => { const mine = teamsOf(uid); let r = rnd() * mine.reduce((s, m) => s + m.share, 0); for (const m of mine) { if ((r -= m.share) <= 0) return m.team; } return mine[0].team; };

  interface Draft { row: Prisma.TaskCreateManyInput; team: T; actualLeft: number; logged: number }
  function newTask(u: U | null, team: T, created: Day, opts: Partial<Prisma.TaskCreateManyInput> = {}): Draft {
    const estimate = (opts.estimateHours as number) ?? pick([6, 8, 8, 12, 12, 16, 16, 20, 24, 32]);
    const title = (opts.title as string) ?? team.titles.pop() ?? `${pick(team.kind.verbs)} ${pick(team.kind.objects)} (follow-up)`;
    const proj = projectsOf(team.deptId);
    const row: Prisma.TaskCreateManyInput = {
      id: id("t"), key: `${team.def.code}-${team.seq++}`, title, description: "", status: "TODO", priority: pick(["LOW", "MEDIUM", "MEDIUM", "MEDIUM", "HIGH", "HIGH", "URGENT"]),
      estimateHours: estimate, unitId: team.id, assigneeId: u?.id ?? null, creatorId: team.leadId, projectId: rnd() < 0.85 && proj.length ? pick(proj).id : null,
      createdAt: fromDay(created), updatedAt: fromDay(created), startDate: fromDay(created), ...opts, };
    const needs = shuffle(team.kind.skills).slice(0, int(1, 2));
    for (const s of needs) taskSkills.push({ taskId: row.id!, skillId: skillId.get(s)! });
    events.push({ id: id("e"), taskId: row.id!, actorId: team.leadId, type: "CREATED", createdAt: fromDay(created) });
    if (u) {
      const override = rnd() < 0.18;
      events.push({ id: id("e"), taskId: row.id!, actorId: team.leadId, type: "ASSIGNED", toValue: u.name, note: override ? pick(OVERRIDES) : null, meta: JSON.stringify({ score: int(62, 96), override }), createdAt: fromDay(created) });
    }
    tasks.push(row);
    return { row, team, actualLeft: estimate * between(0.78, 1.32), logged: 0 };
  }
  const logTime = (uid: string, taskId: string | null, day: Day, hours: number, category: string | null = null) => {
    const last = entries[entries.length - 1];
    if (last && last.userId === uid && last.taskId === taskId && taskId && (last.date as Date).getTime() === fromDay(day).getTime()) last.hours = (last.hours as number) + hours;
    else entries.push({ id: id("x"), userId: uid, taskId, category, date: fromDay(day), hours });
  };

  const HISTORY_FROM = addDays(mondayOf(TODAY), -42);
  const past = eachDay(HISTORY_FROM, addDays(TODAY, -1));
  const inProgress = new Map<string, Draft>();

  for (const u of workers) {
    const p = persons.get(u.id)!;
    let cur: Draft | null = null;
    for (const day of past) {
      const cap = capacityOn(p, day, hol);
      if (cap === 0) continue;
      const total = half(cap * Math.max(0.4, u.busy + between(-0.12, 0.12)));
      const meeting = rnd() < 0.42 ? pick([0.5, 1, 1, 1.5]) : 0;
      if (meeting) logTime(u.id, null, day, meeting, pick(["MEETING", "MEETING", "ADMIN", "SUPPORT", "TRAINING"]));
      let left = total - meeting;
      while (left > 0.24) {
        if (!cur) {
          cur = newTask(u, teamFor(u.id), addDays(day, -int(1, 4)), { status: "IN_PROGRESS", startDate: fromDay(day) });
          events.push({ id: id("e"), taskId: cur.row.id!, actorId: u.id, type: "STATUS", fromValue: "TODO", toValue: "IN_PROGRESS", createdAt: fromDay(day) });
        }
        const use = half(Math.min(left, Math.max(0.5, cur.actualLeft)));
        logTime(u.id, cur.row.id!, day, use);
        cur.actualLeft -= use;
        cur.logged += use;
        left -= use;
        if (cur.actualLeft <= 0.25) {
          const onTime = rnd() < u.reliability;
          const due = onTime ? addDays(day, int(0, 3)) : addDays(day, -int(1, 4));
          Object.assign(cur.row, { status: "DONE", completedAt: fromDay(day), dueDate: fromDay(due), onTime, updatedAt: fromDay(day) });
          events.push({ id: id("e"), taskId: cur.row.id!, actorId: u.id, type: "STATUS", fromValue: "IN_PROGRESS", toValue: "DONE", createdAt: fromDay(day) });
          cur = null;
        }
      }
    }
    if (cur) inProgress.set(u.id, cur);
  }

  // Open work: what everyone is carrying from today, laid end to end so the load stays near each person's target.
  const target = (u: U): number => {
    if (u.name === "Kabir Shah") return 1.42;
    if (u.name === "Arjun Nair") return 0.84;
    if (u.name === "Tanvi Reddy") return 0.28;
    if (u.name === "Sahil Khan") return 0.72;
    if (u.name === "Meera Joshi") return 0.6;
    const r = rnd();
    const base = r < 0.09 ? between(1.06, 1.32) : r < 0.72 ? between(0.7, 0.96) : r < 0.9 ? between(0.48, 0.7) : between(0.15, 0.42);
    return base * (u.role === "EMPLOYEE" ? 1 : 0.78) * Math.min(1.12, Math.max(0.85, u.busy / 0.9));
  };

  for (const u of workers) {
    const p = persons.get(u.id)!;
    const days: Day[] = [];
    for (let d = TODAY; days.length < 10; d = addDays(d, 1)) if (capacityOn(p, d, hol) > 0) days.push(d);
    const aim = target(u);
    const rate = aim * (days.reduce((s, d) => s + capacityOn(p, d, hol), 0) / days.length); // hours of work a day
    let hours = 0;
    const place = (est: number) => {
      const start = days[Math.min(days.length - 1, Math.floor(hours / rate))];
      hours += est;
      return { start, due: days[Math.min(days.length - 1, Math.max(0, Math.ceil(hours / rate) - 1))] };
    };
    const cur = inProgress.get(u.id);
    if (cur) {
      const left = Math.max(2, Math.min(14, Math.round(cur.actualLeft)));
      cur.row.estimateHours = cur.logged + left;
      cur.row.dueDate = fromDay(place(left).due);
      if (rnd() < 0.12) cur.row.status = "IN_REVIEW";
    }
    while (hours / rate < days.length - 0.5) {
      const est = pick([4, 6, 8, 8, 12, 16, 20]);
      const { start, due } = place(est);
      const r = rnd();
      const overdue = rnd() < 0.03 && !fixedNames.has(u.name);
      const lateDue = nextWorkday(addDays(TODAY, -int(3, 6)));
      newTask(u, teamFor(u.id), addDays(TODAY, -int(1, 8)), {
        estimateHours: est,
        status: r < 0.06 ? "BLOCKED" : start === TODAY && r < 0.6 ? "IN_PROGRESS" : "TODO",
        startDate: fromDay(overdue ? addDays(lateDue, -4) : start),
        dueDate: fromDay(overdue ? lateDue : due),
      });
    }

    // Further out the plan thins: what is already known about the six weeks after that.
    const firstTail = addDays(mondayOf(days[days.length - 1]), 7);
    [0.82, 0.7, 0.56, 0.44, 0.32, 0.22].forEach((known, k) => {
      const week = eachDay(addDays(firstTail, 7 * k), addDays(firstTail, 7 * k + 4)).filter((d) => capacityOn(p, d, hol) > 0);
      if (!week.length) return;
      let budget = aim * known * week.reduce((sum, d) => sum + capacityOn(p, d, hol), 0);
      while (budget > 3) {
        const est = Math.min(pick([8, 12, 16, 20, 24]), Math.max(4, Math.round(budget)));
        newTask(u, teamFor(u.id), addDays(TODAY, -int(0, 6)), { estimateHours: est, status: k > 1 && rnd() < 0.5 ? "BACKLOG" : "TODO", startDate: fromDay(week[0]), dueDate: fromDay(week[week.length - 1]) });
        budget -= est;
      }
    });
  }

  // The Platform team's set pieces for the demo.
  const plt = teams.find((t) => t.def.code === "PLT")!;
  const sk = (names: string[]) => names.map((nm) => skillId.get(nm)!);
  const setSkills = (taskId: string, names: string[]) => {
    for (let i = taskSkills.length - 1; i >= 0; i--) if (taskSkills[i].taskId === taskId) taskSkills.splice(i, 1);
    for (const s of sk(names)) taskSkills.push({ taskId, skillId: s });
  };
  // Tanvi is strong in exactly what the unowned urgent task needs, and has room.
  for (const [s, lvl] of [["Node.js", 5], ["SQL", 4]] as const) {
    const sid = skillId.get(s)!;
    const row = userSkills.find((x) => x.userId === tanvi.id && x.skillId === sid);
    if (row) row.level = lvl; else userSkills.push({ userId: tanvi.id, skillId: sid, level: lvl });
    skillOf.get(tanvi.id)!.set(sid, lvl);
  }
  const urgent = newTask(null, plt, addDays(TODAY, -1), { title: "Fix settlement mismatch in payment webhooks", estimateHours: 10, priority: "URGENT", status: "TODO", dueDate: fromDay(nextWorkday(addDays(TODAY, 5))), projectId: projects.find((x) => x.code === "PAY")!.id, description: "Finance reported 14 settlements on 18 November where the webhook amount and the ledger amount differ. Find the cause, patch, and backfill." });
  setSkills(urgent.row.id!, ["Node.js", "SQL"]);
  const sahilTask = newTask(sahil, plt, addDays(TODAY, -3), { title: "Add idempotency keys to the batch transfer API", estimateHours: 20, priority: "HIGH", status: "TODO", dueDate: fromDay(addDays(nextMon, 4)), startDate: fromDay(addDays(nextMon, 1)), projectId: projects.find((x) => x.code === "PAY")!.id });
  setSkills(sahilTask.row.id!, ["Node.js"]);
  const arjunToday = newTask(arjun, plt, addDays(TODAY, -4), { title: "Reduce cold start on the notification service", estimateHours: 6, priority: "HIGH", status: "IN_PROGRESS", dueDate: fromDay(nextWorkday(TODAY)) });
  logTime(arjun.id, arjunToday.row.id!, nextWorkday(addDays(TODAY, -3)), 3);

  // Two skills the organization is genuinely short of, so the planner has something to find.
  const scarce: [string, string, string, number][] = [
    ["PLT", "DevOps", "Move background jobs to the new queue cluster", 40],
    ["PLT", "DevOps", "Set up blue-green deploys for the API", 48],
    ["PLT", "DevOps", "Rotate production database credentials", 24],
    ["MOB", "DevOps", "Build pipeline for the tablet release", 32],
    ["CHE", "Biology", "Draft the NEET biology question bank: genetics", 48],
    ["CHE", "Biology", "Review NEET biology mock paper 2", 32],
    ["PDS", "Biology", "Recorded solutions for the top biology doubts", 40],
    ["KTS", "Biology", "Biology section for mock test 8", 36],
  ];
  for (const [code, skill, title, est] of scarce) {
    const d = newTask(null, teams.find((t) => t.def.code === code)!, addDays(TODAY, -int(1, 5)), { title, estimateHours: est, status: "TODO", priority: "HIGH", startDate: null, dueDate: fromDay(nextWorkday(addDays(TODAY, int(9, 24)))) });
    setSkills(d.row.id!, [skill]);
  }

  // Unowned backlog in every team.
  for (const t of teams) {
    for (let i = 0; i < int(1, 3); i++) {
      newTask(null, t, addDays(TODAY, -int(0, 6)), { status: rnd() < 0.5 ? "BACKLOG" : "TODO", estimateHours: pick([4, 8, 12, 16]), dueDate: rnd() < 0.8 ? fromDay(nextWorkday(addDays(TODAY, int(2, 18)))) : null, startDate: null });
    }
  }

  /* timesheets */
  const sheets: Prisma.TimesheetCreateManyInput[] = [];
  const lastMon = addDays(thisMon, -7);
  for (const u of workers) {
    for (let w = mondayOf(HISTORY_FROM); w < thisMon; w = addDays(w, 7)) {
      let status = "APPROVED";
      if (w === lastMon) {
        const r = rnd();
        status = u.managerId === meera.id ? (u.id === kabir.id ? "DRAFT" : "SUBMITTED") : r < 0.5 ? "SUBMITTED" : r < 0.82 ? "APPROVED" : "DRAFT";
      }
      sheets.push({ id: id("w"), userId: u.id, weekStart: fromDay(w), status, submittedAt: status === "DRAFT" ? null : fromDay(addDays(w, 5)), approverId: status === "APPROVED" ? u.managerId : null, decidedAt: status === "APPROVED" ? fromDay(addDays(w, 8)) : null });
    }
  }

  /* requests, notifications, audit, settings */
  const qaSkill = skillId.get("QA Automation")!;
  const bySkill = (skill: string, teamCode: string) => teams.find((t) => t.def.code === teamCode)!.memberIds.find((m) => skillOf.get(m)?.has(skillId.get(skill)!));
  const requests: Prisma.ResourceRequestCreateManyInput[] = [
    { id: id("r"), requesterId: meera.id, unitId: plt.id, skillId: qaSkill, hours: 20, startDate: fromDay(nextMon), endDate: fromDay(addDays(nextMon, 4)), note: "Regression pass on the payments fixes before Friday's release.", status: "OPEN", createdAt: fromDay(addDays(TODAY, -1)) },
    { id: id("r"), requesterId: teams.find((t) => t.def.code === "GRW")!.leadId, unitId: teams.find((t) => t.def.code === "GRW")!.id, skillId: skillId.get("Design")!, hours: 12, startDate: fromDay(nextMon), endDate: fromDay(addDays(nextMon, 11)), note: "Landing page visuals for the scholarship test campaign.", status: "OPEN", createdAt: fromDay(addDays(TODAY, -2)) },
    { id: id("r"), requesterId: teams.find((t) => t.def.code === "KTS")!.leadId, unitId: teams.find((t) => t.def.code === "KTS")!.id, skillId: skillId.get("Proofreading")!, hours: 16, startDate: fromDay(addDays(thisMon, -7)), endDate: fromDay(addDays(thisMon, 4)), note: "Second proofread of mock test 7.", status: "FULFILLED", proposedUserId: bySkill("Proofreading", "PHY") ?? null, decisionNote: "Covered from Physics Content, 16h over two weeks.", createdAt: fromDay(addDays(TODAY, -12)) },
  ];
  const notifications: Prisma.NotificationCreateManyInput[] = [
    { userId: meera.id, kind: "LOAD_FLAG", severity: "CRIT", title: "Kabir Shah raised a load flag", body: "\"Three payment fixes landed on me this week on top of the CDN work. Something has to move.\"", href: `/people/${kabir.id}`, createdAt: fromDay(TODAY) },
    { userId: arjun.id, kind: "ASSIGNED", severity: "INFO", title: `${arjunToday.row.key} was assigned to you`, body: `${arjunToday.row.title}. Due today.`, href: `/tasks/${arjunToday.row.key}`, createdAt: fromDay(addDays(TODAY, -1)) },
    { userId: byName("Nandini Iyer").id, kind: "REQUEST", severity: "WARN", title: "Platform is asking for QA Automation", body: "20h next week. Regression pass on the payments fixes.", href: "/planner/requests", createdAt: fromDay(addDays(TODAY, -1)) },
  ];
  const admin = byName("Asha Menon");
  const audits: Prisma.AuditLogCreateManyInput[] = [
    { actorId: admin.id, action: "CREATE", entity: "Holiday", summary: "Added holiday Guru Nanak Jayanti on 24 Nov 2026 for all centres", createdAt: fromDay(addDays(TODAY, -20)) },
    { actorId: admin.id, action: "CREATE", entity: "Holiday", summary: "Added holiday Centre maintenance shutdown on 27 Nov 2026 for Kota Centre", createdAt: fromDay(addDays(TODAY, -14)) },
    { actorId: admin.id, action: "UPDATE", entity: "Rules", summary: "Set under-use threshold to 50%", createdAt: fromDay(addDays(TODAY, -9)) },
    { actorId: admin.id, action: "UPDATE", entity: "Membership", summary: "Split a Data analyst 60/40 between Data and Growth", createdAt: fromDay(addDays(TODAY, -6)) },
    { actorId: admin.id, action: "CREATE", entity: "OrgUnit", summary: "Created team Post-production under Video Production", createdAt: fromDay(addDays(TODAY, -40)) },
  ];

  /* write */
  const passwordHash = hashPassword(DEMO_PASSWORD);
  await db.skill.createMany({ data: skillRows });
  await db.user.createMany({ data: users.map((u) => ({ id: u.id, name: u.name, email: email(u.name), title: u.title, role: u.role, passwordHash, workHours: u.workHours, joinedAt: fromDay(addDays(TODAY, -int(120, 1400))) })) });
  await db.orgUnit.createMany({ data: units.map((u) => ({ ...u, parentId: null })) });
  for (const u of units) if (u.parentId) await db.orgUnit.update({ where: { id: u.id }, data: { parentId: u.parentId } });
  for (const u of users) await db.user.update({ where: { id: u.id }, data: { centreId: u.centreId || null, managerId: u.managerId } });
  await db.membership.createMany({ data: memberships });
  await db.userSkill.createMany({ data: userSkills });
  await db.holiday.createMany({ data: holidays });
  await db.leave.createMany({ data: leaves });
  await db.project.createMany({ data: projects });
  await db.task.createMany({ data: tasks });
  await db.taskSkill.createMany({ data: taskSkills });
  await db.taskEvent.createMany({ data: events });
  await db.timeEntry.createMany({ data: entries });
  await db.timesheet.createMany({ data: sheets });
  await db.resourceRequest.createMany({ data: requests });
  await db.notification.createMany({ data: notifications });
  await db.auditLog.createMany({ data: audits });
  await db.setting.createMany({ data: [{ key: "org.name", value: "Meridian Learning" }, { key: "org.demo", value: "true" }, { key: "rules.overloadPct", value: "100" }, { key: "rules.underloadPct", value: "50" }, { key: "rules.sustainedWeeks", value: "3" }] });

  const raised = await syncAlerts();
  console.log(`  ${users.length} people, ${units.length} units, ${tasks.length} tasks, ${entries.length} time entries, ${leaves.length} leaves, ${raised} alerts`);
}

main().then(() => db.$disconnect()).catch(async (e) => { console.error(e); await db.$disconnect(); process.exit(1); });
