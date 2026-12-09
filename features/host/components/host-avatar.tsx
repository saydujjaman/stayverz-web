import Image from "next/image";
import Link from "next/link";
import { HOST_ACCOUNT } from "@/config/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { getI18n } from "@/lib/i18n/server";
import { initialsOf } from "@/lib/format/text";

/** Profile photo in the top bar; opens Account (08.1). */
export async function HostAvatar() {
  const [user, { t }] = await Promise.all([getSessionUser(), getI18n()]);
  if (!user) return null;
  return (
    <Link
      href={HOST_ACCOUNT}
      aria-label={t("nav.account")}
      className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-teal text-small font-semibold text-accent-foreground"
    >
      {user.avatarUrl ? (
        <Image src={user.avatarUrl} alt="" width={36} height={36} className="size-9 object-cover" />
      ) : (
        initialsOf(user.name)
      )}
    </Link>
  );
}
