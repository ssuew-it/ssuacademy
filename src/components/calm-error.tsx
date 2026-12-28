import { LoopingMascot } from "@/components/looping-mascot";

/** Nieudany zapis na ekranie uczestnika: co się stało i że wpisana treść nadal tu jest. */
export function CalmError({ text }: { text: string }) {
  return (
    <div role="alert" className="flex items-center gap-3 rounded-2xl border-2 border-red-200 bg-red-50 px-3 py-2 text-red-900">
      <LoopingMascot pose="oddech" size={76} />
      <p className="flex-1 text-sm font-semibold">
        {text} <span className="font-normal">To, co masz na ekranie, nie zniknęło.</span>
      </p>
    </div>
  );
}
