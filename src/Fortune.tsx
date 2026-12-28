import { useEffect, useState } from "react";
import { api } from "./core";
type Card = {
  number: number;
  name: string;
  reversed: boolean;
  text: string;
  image: string | null;
};
const today = () => {
  const d = new Date();
  const two = (n: number) => String(n).padStart(2, "0");
  return d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate());
};
// Chapter 212: a clockwise turn means yes.
const answers = [
  ["yes", "По часовой стрелке. Ответ — да."],
  ["yes", "Уверенно по часовой. Да, и довольно скоро."],
  ["no", "Против часовой стрелки. Ответ — нет."],
  ["no", "Против часовой. Лучше подождать."],
  ["idle", "Маятник замер. Сведений недостаточно."],
] as const;
export default function Fortune() {
  const [tab, set] = useState<"card" | "pendulum">("card"),
    [card, load] = useState<Card>(),
    [open, turn] = useState(false),
    [failed, fail] = useState(false);
  const [question, ask] = useState(""),
    [turning, swing] = useState(""),
    [answer, tell] = useState("");
  useEffect(() => {
    api<Card>("fortune?day=" + today()).then(load, () => fail(true));
  }, []);
  useEffect(() => {
    if (!turning) return;
    const timer = setTimeout(
      () => tell(answers.find(([, text]) => text === turning)![1]),
      2600,
    );
    return () => clearTimeout(timer);
  }, [turning]);
  const kind = answers.find(([, text]) => text === turning)?.[0] ?? "";
  return (
    <div className="fortune">
      <h2>Гадание дня</h2>
      <div className="row">
        <button
          className="line"
          aria-pressed={tab === "card"}
          onClick={() => set("card")}
        >
          Карта
        </button>
        <button
          className="line"
          aria-pressed={tab === "pendulum"}
          onClick={() => set("pendulum")}
        >
          Маятник
        </button>
      </div>
      {tab === "card" ? (
        failed ? (
          <p>Карты молчат. Попробуйте позже.</p>
        ) : (
          <>
            <button
              className={"dayCard" + (open ? " open" : "")}
              disabled={!card}
              aria-label={open ? card!.name : "Открыть карту дня"}
              onClick={() => turn(true)}
            >
              <span className="dayBack">
                <img src="/seal.svg" alt="" />
              </span>
              <span className={"dayFace" + (card?.reversed ? " reversed" : "")}>
                {card?.image ? <img src={card.image} alt="" /> : card?.name}
              </span>
            </button>
            {open && card ? (
              <div className="dayText">
                <h3>
                  {card.name}
                  {card.reversed ? " · перевёрнутая" : ""}
                </h3>
                <p>{card.text}</p>
                <small>Новая карта появится завтра.</small>
              </div>
            ) : (
              <p>Подумайте о сегодняшнем дне и коснитесь карты.</p>
            )}
          </>
        )
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            tell("");
            swing("");
            const pick = answers[Math.floor(Math.random() * answers.length)][1];
            requestAnimationFrame(() => swing(pick));
          }}
        >
          <div className={"pendulum " + kind} aria-hidden>
            <i />
          </div>
          <label>
            Вопрос, на который можно ответить «да» или «нет»
            <input
              required
              maxLength={160}
              value={question}
              onChange={(e) => {
                ask(e.target.value);
                tell("");
                swing("");
              }}
            />
          </label>
          <p role="status">
            {answer || (turning ? "Повторите вопрос про себя семь раз…" : "")}
          </p>
          <button className="primary" disabled={!!turning && !answer}>
            Спросить маятник
          </button>
        </form>
      )}
    </div>
  );
}
