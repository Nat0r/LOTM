import {
  createContext,
  useContext,
  useRef,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  BookOpen,
  Map,
  Users,
  Network,
  KeyRound,
  Landmark,
  Hourglass,
  Gem,
  ScrollText,
  GalleryVerticalEnd,
  NotebookPen,
  Settings,
  BookMarked,
  House,
  X,
  Pin,
  Waypoints,
} from "lucide-react";
import type { World, Page, RecordView } from "../shared/model";
export const titles: Record<Page, string> = {
  home: "Главная",
  reader: "Чтение",
  map: "Карта мира",
  people: "Персонажи",
  paths: "Мистические пути",
  mystery: "Тайны",
  groups: "Организации",
  events: "Хронология",
  items: "Артефакты",
  history: "История мира",
  tarot: "Клуб Таро",
  notes: "Заметки",
  settings: "Настройки",
  board: "Доска расследования",
  bonds: "Связи героев",
  log: "Журнал открытий",
};
export const icons = {
  home: House,
  reader: BookOpen,
  map: Map,
  people: Users,
  paths: Network,
  mystery: KeyRound,
  groups: Landmark,
  events: Hourglass,
  items: Gem,
  history: ScrollText,
  tarot: GalleryVerticalEnd,
  notes: NotebookPen,
  settings: Settings,
  board: Pin,
  bonds: Waypoints,
  log: BookMarked,
};
export const pages = Object.keys(titles) as Page[];
export const storeKey = "fog:lotm:v1";
export type Note = {
  chapter: number;
  at: number;
  text: string;
  to: string;
  id: string;
};
export type User = {
  current: number;
  done: number;
  max: number;
  asOf: number | null;
  stars: string[];
  marks: Record<number, number>;
  notes: Note[];
  theme: string;
  size: number;
  line: number;
  width: number;
  motion: string;
  audio: boolean;
  // Names in the text open a short card.
  hints: boolean;
  // The boundary before discoveries the reader has not looked at yet.
  news: number | null;
};
export function local(): User {
  const base: User = {
    current: 0,
    done: 0,
    max: 0,
    asOf: null,
    stars: [],
    marks: {},
    notes: [],
    theme: "dark",
    size: 20,
    line: 1.85,
    width: 704,
    motion: "auto",
    audio: false,
    hints: true,
    news: null,
  };
  try {
    return { ...base, ...JSON.parse(localStorage.getItem(storeKey) || "{}") };
  } catch {
    return base;
  }
}
// Heavy effects are chosen for the device unless the reader has decided otherwise.
export type Motion = "full" | "still" | "lite";
const device = navigator as Navigator & {
  deviceMemory?: number;
  connection?: { saveData?: boolean };
};
const weak =
  !!device.connection?.saveData ||
  (device.deviceMemory ?? 8) <= 2 ||
  (device.hardwareConcurrency || 8) <= 2;
export const motionOf = (u: User): Motion =>
  u.motion === "full" || u.motion === "still" || u.motion === "lite"
    ? u.motion
    : weak
      ? "lite"
      : "full";
export const calm = (u: User) =>
  motionOf(u) !== "full" ||
  matchMedia("(prefers-reduced-motion: reduce)").matches;
export function useMedia(query: string) {
  const [fits, set] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const media = matchMedia(query);
    const change = () => set(media.matches);
    change();
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, [query]);
  return fits;
}
export async function api<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch("/api/" + path, {
    method: body ? "POST" : "GET",
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  if (!res.ok)
    throw Error(
      res.status === 403
        ? "Доступ закрыт."
        : (await res.json().catch(() => ({}))).error || "Ошибка сервера",
    );
  return res.json();
}
export type Modal =
  | "progress"
  | "menu"
  | "archive"
  | "note"
  | "news"
  | "search"
  | "fortune"
  | null;
type State = {
  w: World;
  u: User;
  patch: (p: Partial<User>) => void;
  go: (page: Page) => void;
  open: (r?: RecordView) => void;
  modal: (m: Modal) => void;
  progress: (
    done: number,
    asOf?: number | null,
    audio?: boolean,
    quiet?: boolean,
  ) => Promise<void>;
  busy: boolean;
  notify: (s: string) => void;
  read: (n: number, pos?: number, line?: number) => void;
};
export const Context = createContext<State>(null!);
export const useApp = () => useContext(Context);
export function Dialog({
  children,
  close,
  side = false,
  look = "",
}: {
  look?: string;
  children: ReactNode;
  close: () => void;
  side?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={side ? "side" : look}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="dialogBody">
        <button className="close icon" aria-label="Закрыть" onClick={close}>
          <X />
        </button>
        {children}
      </div>
    </dialog>
  );
}
export function Fog() {
  return (
    <div className="fog" aria-hidden>
      <i />
      <i />
      <i />
    </div>
  );
}
export function Empty() {
  const { go } = useApp();
  return (
    <div className="empty">
      <Fog />
      <img src="/seal.svg" alt="" />
      <h2>Здесь пока лишь серый туман</h2>
      <p>Продолжайте чтение, чтобы открыть новые сведения.</p>
      <button className="line" onClick={() => go("reader")}>
        <BookOpen />К чтению
      </button>
    </div>
  );
}
export function fullscreen() {
  if (document.fullscreenElement) void document.exitFullscreen();
  else void document.documentElement.requestFullscreen?.().catch(() => {});
}
// One line under the title. It tells what the section is, never what is in it.
const epigraphs: Partial<Record<Page, string>> = {
  people: "Досье на тех, кого вы уже встретили",
  mystery: "Дела, которые ждут вашей догадки",
  groups: "Гербы, вывески и то, что за ними скрыто",
  events: "Каждая прочитанная глава оставляет запись",
  items: "Кабинет вещей, к которым лучше не прикасаться",
  history: "У этих земель долгая память",
  tarot: "Собрания над серым туманом",
  notes: "Личный дневник. Его видите только вы",
  log: "Что и когда проступило из тумана",
  settings: "Свет, звук и густота тумана",
};
export function Head({ page }: { page: Page }) {
  const { w, modal } = useApp();
  return (
    <div className="heading">
      <div>
        <h1>{titles[page]}</h1>
        {epigraphs[page] && <span className="epigraph">{epigraphs[page]}</span>}
      </div>
      <button className="muted" onClick={() => modal("progress")}>
        <Hourglass />
        До главы {w.limit}
      </button>
    </div>
  );
}
