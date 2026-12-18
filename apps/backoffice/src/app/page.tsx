"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { FullPageSpinner } from "@/components/ui/feedback";
import { useSession } from "@/lib/session";

/** Arahkan ke halaman yang tepat sesuai status login. */
export default function Home() {
  const { status } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (status === "guest") router.replace("/login");
    if (status === "authenticated") router.replace("/dashboard");
  }, [status, router]);

  return <FullPageSpinner />;
}
