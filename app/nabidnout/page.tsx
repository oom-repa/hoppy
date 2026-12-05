import { CarForm } from "@/components/car-form";
import { Disclaimer } from "@/components/disclaimer";
import { requireProfile } from "@/lib/access";

export default async function NewCarPage() {
  await requireProfile();
  return (
    <div className="max-w-3xl">
      <h1 className="h1">Nabídnout auto</h1>
      <Disclaimer className="mb-4" />
      <CarForm />
    </div>
  );
}
