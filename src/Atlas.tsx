import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import {
  Layers,
  Search,
  Maximize2,
  Minimize2,
  Focus,
  Compass,
  Route,
  Waves,
} from "lucide-react";
import { calm, motionOf, useApp, Fog, fullscreen } from "./core";
import { radius, uncharted, voyageLeg, type RecordView } from "../shared/model";
import { plate } from "../shared/plate";
type Place = RecordView & { marker: { x: number; y: number } };
const height = 1024,
  width = (height * plate.width) / plate.height;
const point = (r: Place): L.LatLngTuple => [
  (1 - r.marker.y) * height,
  r.marker.x * width,
];
const bounds: L.LatLngBoundsExpression = [
  [0, 0],
  [height, width],
];
const soniaPins = new Set([
  "b27",
  "b36",
  "b44",
  "b45",
  "b46",
  "b47",
  "b48",
  "b50",
  "b51",
  "b53",
  "b54",
  "b57",
  "b59",
  "b60",
  "b61",
  "b62",
  "b63",
  "b64",
  "b65",
  "b66",
]);
// A dark sky with silent lightning marks lands without known coordinates.
function storm(places: Place[]) {
  const spots = places.filter(uncharted);
  if (!spots.length) return "";
  const xs = spots.map((p) => point(p)[1]),
    ys = spots.map((p) => height - point(p)[0]);
  const x = (Math.min(...xs) + Math.max(...xs)) / 2,
    y = (Math.min(...ys) + Math.max(...ys)) / 2;
  const rx = (Math.max(...xs) - Math.min(...xs)) / 2 + 120,
    ry = (Math.max(...ys) - Math.min(...ys)) / 2 + 88;
  return (
    '<defs><radialGradient id="dusk"><stop offset="35%" stop-color="#1b1626"/><stop offset="100%" stop-color="#1b1626" stop-opacity="0"/></radialGradient></defs><g class="storm" transform="translate(' +
    x +
    " " +
    y +
    ')"><ellipse rx="' +
    rx * 1.2 +
    '" ry="' +
    ry * 1.2 +
    '" fill="url(#dusk)"/><ellipse class="edge" rx="' +
    rx +
    '" ry="' +
    ry +
    '"/><path class="bolt" d="M-62-66l-15 27 12-3-20 34"/><path class="bolt late" d="M72 18l-12 23 11-2-17 30"/></g>'
  );
}
function cover(places: Place[], lite: boolean, animate: boolean) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.innerHTML =
    '<defs><radialGradient id="hole"><stop offset="40%"/><stop offset="100%" stop-color="white"/></radialGradient><mask id="known"><rect width="100%" height="100%" fill="white"/>' +
    places
      .filter((p) => !uncharted(p))
      .map(
        (p) =>
          '<circle fill="url(#hole)" cx="' +
          point(p)[1] +
          '" cy="' +
          (height - point(p)[0]) +
          '" r="' +
          radius(p) +
          '" style="mix-blend-mode:multiply"/>',
      )
      .join("") +
    '</mask></defs><g mask="url(#known)"><rect width="100%" height="100%" fill="#20282b"/>' +
    (lite
      ? ""
      : `<image href="/textures/mist.webp" width="100%" height="100%" preserveAspectRatio="none" opacity=".58"/><image href="/textures/mist.webp" width="100%" height="100%" preserveAspectRatio="none" transform="rotate(180 ${width / 2} ${height / 2})" opacity=".28"/>`) +
    "</g>" +
    storm(places);
  return L.svgOverlay(svg, bounds, {
    className: animate ? "cloudmap" : "staticmap",
  });
}
export default function Atlas() {
  const { w, u, open, modal, read } = useApp();
  const container = useRef<HTMLDivElement>(null),
    leaf = useRef<L.Map | null>(null);
  const lastLevel = useRef(-1);
  const [q, query] = useState(""),
    [index, list] = useState(false),
    [layers, panel] = useState(false),
    [itinerary, showItinerary] = useState(false),
    [types, set] = useState<string[]>([]),
    [routes, toggle] = useState(true),
    [wide, focus] = useState(false);
  const places = w.records.filter(
    (e): e is Place => e.kind === "map" && !!e.marker,
  );
  const visible = places.filter((r) => !types.includes(r.fields["Тип"]));
  const sonia = visible.filter((r) => soniaPins.has(r.id));
  const sea = places.find((r) => r.id === "b39");
  const mapped = new Map(
    visible.filter((r) => !uncharted(r)).map((r) => [r.id, r]),
  );
  const locations = w.records.filter((r) => r.kind === "map");
  const byId = new Map(locations.map((r) => [r.id, r]));
  const legs = locations
    .flatMap((from) =>
      from.links.flatMap((link) => {
        const to = byId.get(link.to);
        return link.label === voyageLeg && to
          ? [{ at: link.at, from, to }]
          : [];
      }),
    )
    .sort((a, b) => a.at - b.at);
  const options = [
    ...new Set(places.map((p) => p.fields["Тип"]).filter(Boolean)),
  ];
  const matches = [
    ...visible,
    ...w.records.filter(
      (r) => r.kind === "map" && !r.marker && r.fields["Слой"] !== "Подложка",
    ),
  ].filter((r) => r.name.toLowerCase().includes(q.toLowerCase()));
  const custom = w.records.find(
    (e) => e.kind === "map" && e.fields["Слой"] === "Подложка" && e.image,
  );
  const still = calm(u);
  function reset(all = false) {
    const map = leaf.current!;
    // On a phone distant uncharted lands would shrink the continent too much.
    const charted = places.filter((p) => !uncharted(p));
    const shown =
      !all && map.getSize().x < 700 && charted.length ? charted : places;
    if (places.length)
      map.fitBounds(L.latLngBounds(shown.map(point)), {
        animate: false,
        maxZoom: 1.0,
        padding: [Math.min(82, map.getSize().x * 0.12), 72],
      });
    else map.fitBounds(bounds, { animate: false });
  }
  useEffect(() => {
    const map = L.map(container.current!, {
      crs: L.CRS.Simple,
      attributionControl: false,
      maxBounds: [
        [-300, -460],
        [height + 300, width + 460],
      ],
      minZoom: -3,
      maxZoom: 4,
      zoomSnap: 0.25,
      zoomDelta: 0.75,
      zoomControl: false,
      zoomAnimation: !still,
      fadeAnimation: !still,
    });
    leaf.current = map;
    reset();
    L.control
      .zoom({
        position: "bottomright",
        zoomInTitle: "Приблизить",
        zoomOutTitle: "Отдалить",
      })
      .addTo(map);
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(container.current!);
    // Leaflet 1.9 may finish a CSS zoom after React detaches the map pane.
    let zooming = false;
    map.on("zoomstart", () => {
      zooming = true;
    });
    map.on("zoomend", () => {
      zooming = false;
    });
    const change = () => focus(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", change);
    return () => {
      observer.disconnect();
      document.removeEventListener("fullscreenchange", change);
      if (zooming) {
        map.stop();
        window.setTimeout(() => map.remove(), 350);
      } else map.remove();
    };
  }, []);
  useEffect(() => {
    const map = leaf.current!,
      group = L.layerGroup().addTo(map);

    const pins: { r: Place; caption: HTMLSpanElement; marker: L.Marker }[] = [];
    if (places.length) {
      // Move from the fog to the first known places once. Later updates leave the viewport alone.
      if (lastLevel.current === 0) reset();
      L.imageOverlay("/api/plate?at=" + w.limit, bounds).addTo(group);
      if (custom?.image) {
        const legacyWidth = (height * 1350) / plate.height;
        L.imageOverlay(custom.image.src, [
          [0, 0],
          [height, legacyWidth],
        ]).addTo(group);
      }
      cover(places, motionOf(u) === "lite", lastLevel.current < w.limit).addTo(
        group,
      );
      if (routes) {
        for (const { from, to, at } of legs) {
          const a = mapped.get(from.id),
            b = mapped.get(to.id);
          if (a && b)
            L.polyline([point(a), point(b)], {
              color: "#762c25",
              dashArray: "6 6",
              weight: 3,
            })
              .bindTooltip(
                Object.assign(document.createElement("span"), {
                  textContent: `${from.name} → ${to.name} · глава ${at}`,
                }),
              )
              .on("click", () => read(at, 0))
              .addTo(group);
        }
      }
      for (const r of visible) {
        const river = r.fields["Тип"] === "Река";
        const region = r.fields["Тип"] === "Государство";
        const lost = uncharted(r);
        const size = river ? 13 : region ? 15 : 19;
        const caption = document.createElement("span");
        caption.className = "caption";
        caption.textContent = r.name;
        const marker = L.marker(point(r), {
          icon: L.divIcon({
            html: caption,
            className:
              "pin" +
              (lost ? " lost" : river ? " stream" : region ? " region" : ""),
            iconSize: [size, size],
          }),
          title: r.name + (lost ? " · место условное" : ""),
          alt: r.name,
          keyboard: true,
        })
          .addTo(group)
          .on("click", () => open(r));
        pins.push({ r, caption, marker });
      }
    }
    function layout() {
      if (!map.getContainer().isConnected) return;
      const screen = map.getSize();
      const spots = pins.map(({ r }) => map.latLngToContainerPoint(point(r)));
      const used = spots.map(({ x, y }) => ({
        x: x - 10,
        y: y - 10,
        w: 20,
        h: 20,
      }));
      pins.forEach(({ r, caption }, i) => {
        const { x, y } = spots[i];
        caption.style.visibility = "hidden";
        if (r.fields["Тип"] === "Река" && map.getZoom() < 1) return;
        const w = caption.offsetWidth,
          h = caption.offsetHeight;
        const top = [-w / 2, -h - 15],
          bottom = [-w / 2, 15],
          left = [-w - 14, -h / 2],
          right = [14, -h / 2];
        const choices =
          r.fields["Тип"] === "Государство"
            ? [bottom, top, left, right]
            : r.marker.y > 0.56
              ? [right, bottom, top, left]
              : [top, left, right, bottom];
        choices.push(
          [-w + 14, -h - 17],
          [-w + 14, 17],
          [-w - 10, -h - 12],
          [-w - 10, 12],
          [-w / 2, -h - 37],
          [-w / 2, 37],
        );
        const chosen = choices.find(([dx, dy]) => {
          const a = x + dx,
            b = y + dy;
          if (a < 3 || a + w > screen.x - 3 || b < 0 || b + h > screen.y)
            return false;
          return !used.some(
            (box) =>
              a < box.x + box.w + 4 &&
              a + w + 4 > box.x &&
              b < box.y + box.h + 4 &&
              b + h + 4 > box.y,
          );
        });
        if (chosen) {
          const [dx, dy] = chosen;
          used.push({ x: x + dx, y: y + dy, w, h });
          caption.style.transform = "translate(" + dx + "px," + dy + "px)";
          caption.style.visibility = "visible";
        }
      });
    }
    layout();
    void document.fonts.ready.then(layout);
    map.on("zoomend moveend resize", layout);
    lastLevel.current = w.limit;
    return () => {
      map.off("zoomend moveend resize", layout);
      map.removeLayer(group);
    };
  }, [w, types, routes]);
  return (
    <main className={"atlas" + (wide ? " wide" : "")}>
      <div
        className="map"
        ref={container}
        onPointerDown={() => {
          list(false);
          query("");
          panel(false);
          showItinerary(false);
        }}
      />
      {places.length > 0 && (
        <div className="mapCredit">
          <a
            href="https://thefoolsarchives.com/en/map"
            target="_blank"
            rel="noreferrer"
          >
            The Fool&apos;s Archives ↗
          </a>
          <span>Разметка условная · 阙憾空城 / SooYouna</span>
        </div>
      )}
      {!places.length && (
        <div className="unknown">
          <Fog />
          <Compass />
          <h2>Здесь пока лишь серый туман</h2>
          <p>Завершите главу, чтобы открыть первые места.</p>
        </div>
      )}
      <div className="cartography">
        <div>
          <label className="search">
            <Search />
            <input
              placeholder="Найти место"
              aria-label="Найти место"
              value={q}
              onFocus={() => {
                list(true);
                panel(false);
                showItinerary(false);
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  list(false);
                  query("");
                }
              }}
              onChange={(e) => query(e.target.value)}
            />
          </label>
          {(q || index) && (
            <section>
              {matches.map((p) => (
                <button
                  key={p.id}
                  onClick={() => {
                    if (p.marker)
                      leaf.current?.flyTo(point(p as Place), 2.5, {
                        animate: !still,
                      });
                    query("");
                    list(false);
                    open(p);
                  }}
                >
                  {p.name}
                  {!p.marker && <small>Без координат</small>}
                  {p.marker && uncharted(p) && <small>Место условное</small>}
                </button>
              ))}
              {!matches.length && "Нет открытых мест"}
            </section>
          )}
        </div>
        <button
          aria-label="Слои"
          aria-pressed={layers}
          onClick={() => {
            panel(!layers);
            list(false);
            query("");
            showItinerary(false);
          }}
        >
          <Layers />
        </button>
        {legs.length > 0 && (
          <button
            aria-label="Маршрут путешествия"
            aria-expanded={itinerary}
            onClick={() => {
              showItinerary(!itinerary);
              list(false);
              query("");
              panel(false);
            }}
          >
            <Route />
          </button>
        )}
        {sea && sonia.length >= 2 && (
          <button
            aria-label={
              "Приблизить " +
              sea.name.charAt(0).toLowerCase() +
              sea.name.slice(1)
            }
            title={sea.name}
            onClick={() => {
              list(false);
              query("");
              panel(false);
              showItinerary(false);
              leaf.current?.fitBounds(L.latLngBounds(sonia.map(point)), {
                maxZoom: 1.5,
                paddingTopLeft: [28, 72],
                paddingBottomRight: [28, 60],
                animate: false,
              });
            }}
          >
            <Waves />
          </button>
        )}
        <button aria-label="Вся карта" onClick={() => reset(true)}>
          <Focus />
        </button>
        <button
          aria-label="На весь экран"
          onClick={() => {
            focus(!wide);
            fullscreen();
          }}
        >
          {wide ? <Minimize2 /> : <Maximize2 />}
        </button>
        {layers && (
          <section className="layers">
            {options.map((t) => (
              <label key={t} className="check">
                <input
                  type="checkbox"
                  checked={!types.includes(t)}
                  onChange={() =>
                    set(
                      types.includes(t)
                        ? types.filter((v) => v !== t)
                        : [...types, t],
                    )
                  }
                />
                {t}
              </label>
            ))}
            <label className="check">
              <input
                type="checkbox"
                checked={routes}
                onChange={() => toggle(!routes)}
              />
              Маршруты
            </label>
          </section>
        )}
        {itinerary && legs.length > 0 && (
          <section className="itinerary" aria-label="Маршрут путешествия">
            <h2>Пройденный маршрут</h2>
            <ol>
              {legs.map(({ from, to, at }) => (
                <li key={`${at}:${from.id}:${to.id}`}>
                  <div className="stops">
                    <button onClick={() => open(from)}>{from.name}</button>
                    <span aria-hidden="true">→</span>
                    <button onClick={() => open(to)}>{to.name}</button>
                  </div>
                  <button className="legChapter" onClick={() => read(at, 0)}>
                    Глава {at}
                  </button>
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>
      <button className="legend" onClick={() => modal("progress")}>
        Глава {w.limit}
        {w.limit > 0 ? " · Фанатская карта" : ""}
        {places.some(uncharted) ? " · фиолетовым — место неизвестно" : ""}
        {custom ? " · " + custom.image?.credit : ""}
      </button>
    </main>
  );
}
