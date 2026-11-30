import { t as tr, type MsgKey } from "@bite/shared";
import { CatchDialog } from "../components/CatchDialog";

/** Демо окна улова: /?demo=catch. Данные ненастоящие, кнопки ничего не делают */
export function CatchDemo() {
  const t = (k: MsgKey) => tr("ru", k);
  return (
    <div className="app" data-tab="fish" style={{ background: "url(/locations/reed_pond.jpg) center/cover" }}>
      <main className="screen" style={{ position: "relative" }}>
        <CatchDialog lang="ru" t={t} info={{ fishId: "carp", weightKg: 4.82, xp: 46, price: 312, badge: "trophyBest", karma: 3 }}
          onSell={() => {}} onRelease={() => {}} onClose={() => {}} />
      </main>
    </div>
  );
}
