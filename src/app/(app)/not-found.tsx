import Link from "next/link";
import { Empty } from "@/components/ui";

export default function NotFound() {
  return (
    <Empty title="That page is not on your sheet" action={<Link href="/login" className="btn">Back to your home</Link>}>
      It may not exist, or your role may not include it. If you expected to see it, ask your admin to check your role.
    </Empty>
  );
}
