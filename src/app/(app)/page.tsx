import { redirect } from "next/navigation";
import { homeFor, requireMe } from "@/lib/auth";

export default async function Home() {
  redirect(homeFor((await requireMe()).role));
}
