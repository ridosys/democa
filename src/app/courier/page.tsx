import { Bike } from "lucide-react";
import { LocaleSwitcher } from "@/components/shared/locale-switcher";
import { getLocale } from "@/i18n/server";

export const metadata = {
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

const messages = {
  ar: {
    title: "مساحة التوصيل",
    description: "افتح الرابط الشخصي الذي أرسله لك المتجر لعرض طلبات التوصيل المخصصة لك.",
    help: "إذا لم يصلك الرابط أو لم يعد يعمل، اطلب رابطًا جديدًا من مسؤول المتجر.",
  },
  fr: {
    title: "Espace livreur",
    description: "Ouvrez le lien personnel envoyé par la boutique pour consulter vos livraisons.",
    help: "Si vous n’avez pas reçu le lien ou s’il ne fonctionne plus, demandez un nouveau lien au responsable de la boutique.",
  },
  en: {
    title: "Courier portal",
    description: "Open the personal link the store sent you to see your assigned deliveries.",
    help: "If you didn’t receive a link or it stopped working, ask the store manager for a new one.",
  },
};

export default async function CourierPage() {
  const message = messages[await getLocale()];
  return (
    <main className="grid min-h-dvh place-items-center bg-muted/40 p-4">
      <section className="w-full max-w-md rounded-2xl border bg-card p-6 text-center text-card-foreground shadow-sm">
        <div className="flex justify-end">
          <LocaleSwitcher className="h-10" />
        </div>
        <div className="mx-auto grid size-16 place-items-center rounded-2xl bg-primary/10 text-primary">
          <Bike className="size-8" aria-hidden />
        </div>
        <h1 className="mt-5 text-2xl font-bold">{message.title}</h1>
        <p className="mt-3 leading-7">{message.description}</p>
        <p className="mt-5 border-t pt-5 text-sm leading-6 text-muted-foreground">
          {message.help}
        </p>
      </section>
    </main>
  );
}
