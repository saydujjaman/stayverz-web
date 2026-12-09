import { LogOut } from "lucide-react";
import { Button, type ButtonVariant } from "@/components/ui/button";
import { getI18n } from "@/lib/i18n/server";
import { signOut } from "../actions";

export async function SignOutButton({ variant = "secondary", className }: { variant?: ButtonVariant; className?: string }) {
  const { t } = await getI18n();
  return (
    <form action={signOut} className={className}>
      <Button type="submit" variant={variant} leadingIcon={<LogOut className="size-4" aria-hidden="true" />}>
        {t("auth.logOut")}
      </Button>
    </form>
  );
}
