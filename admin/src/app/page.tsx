import { redirect } from "next/navigation";

// The admin app's pages live under /admin; send the bare domain there.
export default function Home() {
  redirect("/admin");
}
