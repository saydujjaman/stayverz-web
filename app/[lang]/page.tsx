import { redirect } from "next/navigation";
import { Suspense } from "react";
import { BrandLoader } from "@/components/shared/brand-loader";
import { ROLE_HOME } from "@/config/roles";
import { LOGIN_PATH } from "@/config/session";
import { getSessionUser } from "@/lib/auth/session";

async function HomeRedirect(): Promise<null> {
  const user = await getSessionUser();
  redirect(user ? ROLE_HOME[user.role] : LOGIN_PATH);
}

/** Sends signed-in users to their role's home and everyone else to sign in. */
export default function HomePage() {
  return (
    <Suspense fallback={<BrandLoader />}>
      <HomeRedirect />
    </Suspense>
  );
}
