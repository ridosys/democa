import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { LoginForm } from "@/features/auth/components/login-form";
import { LocaleSwitcher } from "@/components/shared/locale-switcher";
import { BrandMark } from "@/components/shared/brand-mark";
import { getSystemSettings } from "@/features/settings/queries";
import { getDictionary } from "@/i18n/server";

export default async function LoginPage() {
  const [t, settings] = await Promise.all([
    getDictionary(),
    getSystemSettings(),
  ]);

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-5 px-4 py-8">
      <div className="flex w-full max-w-[25rem] items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <BrandMark size="lg" logoUrl={settings.logoUrl} />
          <span className="truncate text-lg font-semibold">{settings.appName}</span>
        </div>
        <LocaleSwitcher />
      </div>
      <div className="w-full max-w-[25rem] space-y-6">
        <Card className="rounded-2xl shadow-menu sm:[--card-spacing:--spacing(6)]">
          <CardHeader>
            <CardTitle><h1 className="text-2xl font-semibold">{t.auth.loginTitle}</h1></CardTitle>
          </CardHeader>
          <CardContent>
            <LoginForm />
          </CardContent>
        </Card>

        <p className="text-center text-xs text-muted-foreground">
          © {new Date().getFullYear()} {settings.appName}
        </p>
      </div>
    </main>
  );
}
