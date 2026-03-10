"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function TrafficPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/traffic/dashboard");
  }, [router]);

  return (
    <div className="flex items-center justify-center h-full">
      <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[#0ea5e9]"></div>
    </div>
  );
}
