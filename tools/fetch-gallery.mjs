// Downloads illustrations for groups, artifacts, paths and places into data/portraits.
// They belong to their authors and stay on this computer: data/ is not in the repository.
// Usage: node tools/fetch-gallery.mjs [--force]
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";
const wiki = "https://lordofmysteries.wiki.gg/";
const folder = "data/portraits/";
const art = "Иллюстрация",
  show = "Дунхуа",
  emblem = "Эмблема",
  game = "Карточная игра";
// id, file on the wiki, kind of picture, focus x, focus y, options.
// The last number enlarges the picture around the focus.
// "whole" keeps an emblem uncropped. "quiet" hides a link whose title is a spoiler.
const list = [
  [
    "g1",
    "Sacred Emblem - Church of the Evernight Goddess2.png",
    emblem,
    50,
    50,
    "whole",
  ],
  ["g2", "EP 3 - Nighthawks on operation.jpg", show, 50, 30],
  ["g3", "EP 2 - Blackthorn sign.jpg", show, 50, 50],
  ["g4", "EP 4 - Tingen Divination Club.jpg", show, 50, 50],
  ["g5", "Visionary Symbol2.png", emblem, 50, 50, "whole quiet"],
  ["g6", "EP 5 - Mandated Punishers.jpg", show, 50, 30],
  ["g7", "Paragon Symbol2.png", emblem, 50, 50, "whole quiet"],
  ["g8", "Hanged Man Symbol2.png", emblem, 50, 50, "whole quiet"],
  ["g9", "Secret Order Emblem.png", emblem, 50, 50, "whole"],
  ["g10", "EP 1 - Tarot Club First Meeting.jpg", show, 50, 50],
  ["g11", "Antigonus logo.png", emblem, 50, 50],
  [
    "g12",
    "Sacred Emblem - Church of the Lord of Storms2.png",
    emblem,
    50,
    50,
    "whole",
  ],
  [
    "g13",
    "Sacred Emblem - Church of the God of Steam and Machinery2.png",
    emblem,
    50,
    50,
    "whole",
  ],
  [
    "g14",
    "Sacred Emblem - Church of the Eternal Blazing Sun2.png",
    emblem,
    50,
    50,
    "whole",
  ],
  [
    "g15",
    "Sacred Emblem - Church of the God of Combat2.png",
    emblem,
    50,
    50,
    "whole",
  ],
  ["g16", "Demoness Symbol2.png", emblem, 50, 50, "whole quiet"],
  ["g17", "Door Symbol2.png", emblem, 50, 50, "whole quiet"],
  ["g18", "Hermit Symbol2.png", emblem, 50, 50, "whole quiet"],
  [
    "g19",
    "Sacred Emblem - Church of the God of Knowledge and Wisdom2.png",
    emblem,
    50,
    50,
    "whole",
  ],
  ["i1", "EP 1 - Audrey and Broken Mirror.jpg", show, 50, 50],
  ["i2", "Quill of Alzuhod.png", art, 50, 50, "whole quiet"],
  ["i3", "EP 3 - 2-049 (cropped).jpg", show, 50, 20],
  ["i4", "Mutated Sun Sacred Emblem Crop.png", art, 50, 50],
  ["i5", "Azik's Copper Whistle Card.png", game, 50, 50, "whole"],
  ["i6", "EP 8 - Flaring Sun Charm (cropped).jpg", show, 50, 50],
  ["i7", "EP 3 - Antigonus Family's Notebook (cropped).jpg", show, 50, 50],
  ["i8", "Creeping Hunger (card game)(cropped).png", game, 50, 50, "whole"],
  ["i9", "HK-Spirit Medium's Mirror.jpg", art, 50, 50],
  ["i10", "EP 13 - Saint Selena's Ashes 049 (cropped).jpeg", show, 50, 50],
  ["i11", "EP 13 - Blood Vessel Thief.jpeg", show, 50, 50],
  ["i12", "EP 7 - Misfortune Cloth Puppet (cropped).jpg", show, 50, 25],
  ["i13", "Topaz Pendulum.png", art, 50, 50],
  ["i14", "Blue Avenger Manhua 2025.jpg", "Маньхуа", 50, 50],
  ["i15", "Slumber Charm.png", art, 50, 50, "whole"],
  ["h2", "EP 1 - Above the Gray Fog.jpg", show, 50, 50],
  ["h3", "Giant King’s Court Official.png", art, 50, 50, "quiet"],
  ["h10", "Roselle Gustav Official Crop.png", art, 50, 15],
  ["h11", "Paths of the Divine - First Blasphemy Slate.png", game, 50, 50],
  ["t1", "Fool Symbol2.png", emblem, 50, 50, "whole quiet"],
  ["t2", "Visionary Symbol2.png", emblem, 50, 50, "whole quiet"],
  ["t3", "Tyrant Symbol2.png", emblem, 50, 50, "whole quiet"],
  ["k1", "TencentVideo - 00 THE FOOL.jpg", "Карта Таро", 50, 50],
  ["k2", "TencentVideo - 11 JUSTICE.jpg", "Карта Таро", 50, 50],
  ["k3", "TencentVideo - 12 THE HANGEDMAN.jpg", "Карта Таро", 50, 50],
  ["k4", "TencentVideo - 19 THE SUN.jpg", "Карта Таро", 50, 50],
  ["m0", "TencentVideo - 00 THE FOOL.jpg", "Карта Таро", 50, 50],
  ["m1", "TencentVideo - 01 THE MAGICIAN.jpg", "Карта Таро", 50, 50],
  ["m2", "TencentVideo - 02 THE HIGH PRIESTESS.jpg", "Карта Таро", 50, 50],
  ["m3", "TencentVideo - 03 THE EMPRESS.jpg", "Карта Таро", 50, 50],
  ["m4", "TencentVideo - 04 THE EMPEROR.jpg", "Карта Таро", 50, 50],
  ["m5", "TencentVideo - 05 THE HIEROPHANT.jpg", "Карта Таро", 50, 50],
  ["m6", "TencentVideo - 06 THE LOVERS.jpg", "Карта Таро", 50, 50],
  ["m7", "TencentVideo - 07 THE CHARIOT.jpg", "Карта Таро", 50, 50],
  ["m8", "TencentVideo - 08 STRENGTH.jpg", "Карта Таро", 50, 50],
  ["m9", "TencentVideo - 09 THE HERMIT.jpg", "Карта Таро", 50, 50],
  ["m10", "TencentVideo - 10 WHEEL OF FORTUNE.jpg", "Карта Таро", 50, 50],
  ["m11", "TencentVideo - 11 JUSTICE.jpg", "Карта Таро", 50, 50],
  ["m12", "TencentVideo - 12 THE HANGEDMAN.jpg", "Карта Таро", 50, 50],
  ["m13", "TencentVideo - 13 THE DEATH.jpg", "Карта Таро", 50, 50],
  ["m14", "TencentVideo - 14 TEMPERANCE.jpg", "Карта Таро", 50, 50],
  ["m15", "TencentVideo - 15 THE DEVIL.jpg", "Карта Таро", 50, 50],
  ["m16", "TencentVideo - 16 THE TOWER.jpg", "Карта Таро", 50, 50],
  ["m17", "TencentVideo - 17 THE STAR.jpg", "Карта Таро", 50, 50],
  ["m18", "TencentVideo - 18 THE MOON.jpg", "Карта Таро", 50, 50],
  ["m19", "TencentVideo - 19 THE SUN.jpg", "Карта Таро", 50, 50],
  ["m20", "TencentVideo - 20 JUDGEMENT.jpg", "Карта Таро", 50, 50],
  ["m21", "TencentVideo - 21 THE WORLD.jpg", "Карта Таро", 50, 50],
  ["t4", "Sun Symbol2.png", emblem, 50, 50, "whole quiet"],
  [
    "b15",
    "Donghua Concept Art - Forsaken Land of the Gods.jpg",
    "Концепт дунхуа",
    50,
    50,
  ],
  [
    "b13",
    "Donghua Concept Art - The Mortuary and Farewell Hall.jpg",
    "Концепт дунхуа",
    50,
    50,
  ],
  ["b1", "Tingen City Official.jpg", art, 50, 50],
  ["b4", "Backlund Official - River.png", art, 50, 50],
  [
    "b12",
    "Donghua Concept Art - Saint Selena Cathedral.jpg",
    "Концепт дунхуа",
    50,
    50,
  ],
  ["p1", "Visionary Symbol2.png", emblem, 50, 50, "whole quiet"],
  ["p2", "Tyrant Symbol2.png", emblem, 50, 50, "whole quiet"],
  ["p3", "Fool Symbol2.png", emblem, 50, 50, "whole quiet"],
  ["p4", "Darkness Symbol2.png", emblem, 50, 50, "whole quiet"],
  ["p5", "Demoness Symbol2.png", emblem, 50, 50, "whole quiet"],
  ["p6", "Hermit Symbol2.png", emblem, 50, 50, "whole quiet"],
  ["p7", "Death Symbol2.png", emblem, 50, 50, "whole quiet"],
  ["p8", "Door Symbol2.png", emblem, 50, 50, "whole quiet"],
  ["p9", "Error Symbol2.png", emblem, 50, 50, "whole quiet"],
  ["p10", "Paragon Symbol2.png", emblem, 50, 50, "whole quiet"],
  ["p11", "Wheel of Fortune Symbol2.png", emblem, 50, 50, "whole quiet"],
  ["p12", "Hanged Man Symbol2.png", emblem, 50, 50, "whole quiet"],
  ["p13", "Justiciar Symbol2.png", emblem, 50, 50, "whole quiet"],
  ["p14", "Twilight Giant Symbol2.png", emblem, 50, 50, "whole quiet"],
  ["p15", "Sun Symbol2.png", emblem, 50, 50, "whole quiet"],
  ["p16", "Black Emperor Symbol2.png", emblem, 50, 50, "whole quiet"],
  ["p17", "Red Priest Symbol2.png", emblem, 50, 50, "whole quiet"],
  ["p18", "Abyss Symbol2.png", emblem, 50, 50, "whole quiet"],
  ["p19", "Chained Symbol2.png", emblem, 50, 50, "whole quiet"],
  ["p20", "White Tower Symbol2.png", emblem, 50, 50, "whole quiet"],
  // Volume II
  [
    "a37",
    "Taiwan Light Novel LOTM Arc 2 Faceless - Volume 1 Commission of Gold Pound - Ian Wright Illustration.jpg",
    art,
    27,
    1,
    "quiet",
    3.1,
  ],
  [
    "a38",
    "Taiwan Light Novel LOTM Arc 2 Faceless - Volume 2 Miss Spirit Stelyn Sammer Illustration (cropped).png",
    art,
    50,
    10,
    "quiet",
  ],
  [
    "a51",
    "Taiwan Light Novel LOTM Arc 2 Faceless - Volume 3 Magician - Maric illustrations.jpg",
    art,
    30,
    6,
    "quiet",
    3.6,
  ],
  ["a53", "Darkwill Manhua 2020.jpg", "Маньхуа", 66, 2, "quiet", 1.7],
  ["a56", "Sharron Official Crop.png", art, 50, 1, "quiet", 3.4],
  ["a59", "Bernadette Gustav Official Crop.png", art, 47, 2, "", 2.7],
  ["a60", "Talim crop.jpg", art, 50, 10],
  [
    "a61",
    "Taiwan Light Novel LOTM Arc 2 Faceless - Volume 7 Looking for the Fool - Mike Joseph Illustration (cropped).png",
    art,
    50,
    4,
    "quiet",
    1.4,
  ],
  ["a63", "THvol17.jpg", art, 38, 10, "", 1.6],
  ["a66", "Cattleya Official Crop.png", art, 38, 0, "", 3],
  [
    "a69",
    "Taiwan Light Novel LOTM Arc 2 Faceless - Volume 4 Card of Blasphemy - Lovia Tiffany Illustration (cropped).png",
    art,
    50,
    10,
    "quiet",
  ],
  ["a74", "SP 3 - Earl Hall.jpg", show, 55, 25, "", 1.2],
  ["a75", "Emlyn White Official Crop.png", art, 57, 5, "", 3.4],
  [
    "a78",
    "Taiwan Light Novel LOTM Arc 2 Faceless - Volume 7 Looking for the Fool - Aaron Ceres Illustration.jpg",
    art,
    28,
    5,
    "quiet",
    4,
  ],
  ["a82", "THvol18.jpg", art, 47, 8, "", 1.6],
  ["a83", "OldKohler.jpg", art, 55, 6, "", 1.4],
  ["a85", "Amon Official Crop.png", art, 33, 1, "", 2.6],
  ["a86", "Colin Iliad Official Crop.png", art, 28, 0, "", 2.7],
  ["a91", "Ace Snake - Special 3.png", show, 68, 8, "", 1.7],
  ["a99", "PallasNegan (2).png", art, 50, 12, "", 1.3],
  ["a101", "Edessak crop.jpg", art, 48, 3, "", 1.5],
  ["i19", "HK-Master Key.jpg", art, 50, 6, "", 1.7],
  ["i22", "Cards of Blasphemy - Black Emperor Card.jpg", art, 50, 4, "", 1.5],
  ["i24", "HK-Scarlet Lunar Corona.jpg", art, 50, 6, "", 1.7],
  ["i26", "HK-Sun Brooch.jpg", art, 50, 5, "", 1.7],
  ["i27", "HK-Biological Poison Bottle.jpg", art, 50, 3, "", 1.7],
  ["i28", "HK-Arrodes.jpg", art, 50, 4, "", 1.7],
  ["i29", "OC20 Paper Crane.png", game, 50, 6, "", 1.4],
  ["i36", "HK-Angel of Concealment.jpg", art, 50, 5, "quiet", 1.5],
  ["g25", "Earth Mother Emblem.jpg", emblem, 50, 25, "", 2],
  ["g21", "Moon Symbol2.png", emblem, 50, 50, "whole quiet"],
  ["g22", "Abyss Symbol2.png", emblem, 50, 50, "whole quiet"],
  ["g23", "Chained Symbol2.png", emblem, 50, 50, "whole quiet"],
  ["g24", "Death Symbol2.png", emblem, 50, 50, "whole quiet"],
  ["g27", "Black Emperor Symbol2.png", emblem, 50, 50, "whole quiet"],
  ["g29", "Door Symbol2.png", emblem, 50, 50, "whole quiet"],
  ["g31", "Error Symbol2.png", emblem, 50, 50, "whole quiet"],
  ["b19", "Backlund Official - River.png", art, 50, 50],
  ["b24", "Backlund Official - Factories.jpg", art, 50, 50],
  ["p21", "Moon Symbol2.png", emblem, 50, 50, "whole quiet"],
  ["p22", "Mother Symbol2.png", emblem, 50, 50, "whole quiet"],
  ["t6", "Door Symbol2.png", emblem, 50, 50, "whole quiet"],
  ["t7", "Moon Symbol2.png", emblem, 50, 50, "whole quiet"],
  ["k5", "TencentVideo - 21 THE WORLD.jpg", "Карта Таро", 50, 50],
  ["k6", "TencentVideo - 01 THE MAGICIAN.jpg", "Карта Таро", 50, 50],
  ["k7", "TencentVideo - 18 THE MOON.jpg", "Карта Таро", 50, 50],
  ["k8", "TencentVideo - 09 THE HERMIT.jpg", "Карта Таро", 50, 50],
];
const force = process.argv.includes("--force");
const agent = { "user-agent": "above-the-fog/1.0 (personal reader)" };
const index = existsSync(folder + "index.json")
  ? JSON.parse(readFileSync(folder + "index.json", "utf8"))
  : {};
let failed = 0;
for (const [id, file, kind, x, y, options = "", zoom = 1] of list) {
  const known = index[id];
  if (
    !force &&
    known?.file === file &&
    known.zoom === zoom &&
    known.x === x &&
    known.y === y &&
    existsSync(folder + id + "." + known.format)
  )
    continue;
  try {
    const query = await fetch(
      wiki +
        "api.php?action=query&format=json&prop=imageinfo&iiprop=url&iiurlwidth=" +
        (options.includes("whole") || "km".includes(id[0])
          ? 320
          : zoom > 1.5
            ? 1280
            : 640) +
        "&titles=" +
        encodeURIComponent("File:" + file),
      { headers: agent },
    );
    const page = Object.values((await query.json()).query.pages)[0];
    const info = page.imageinfo?.[0];
    if (!info) throw Error("нет на вики");
    const origin = info.thumburl || info.url;
    let bytes = Buffer.from(
      await (await fetch(origin, { headers: agent })).arrayBuffer(),
    );
    const format =
      bytes.readUInt32BE(0) === 0x89504e47
        ? "png"
        : bytes.readUInt16BE(0) === 0xffd8
          ? "jpeg"
          : "";
    if (!format) throw Error("неизвестный формат");
    // Emblems come with wide transparent margins.
    if (options.includes("whole") && format === "png")
      bytes = await sharp(bytes).trim({ threshold: 60 }).png().toBuffer();
    writeFileSync(folder + id + "." + format, bytes);
    index[id] = {
      file,
      ...(options.includes("quiet") ? {} : { url: info.descriptionurl }),
      ...(options.includes("whole") ? { whole: true } : {}),
      zoom,
      x,
      y,
      format,
      credit: kind + " · Lord of Mysteries Wiki",
      origin,
    };
    console.log(id, file, Math.round(bytes.length / 1024) + " КБ");
  } catch (err) {
    failed++;
    console.error(id, file, err.message);
  }
}
writeFileSync(folder + "index.json", JSON.stringify(index, null, 2));
console.log("Готово. Ошибок:", failed);
