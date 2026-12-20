import { DISTRICT_POINTS } from "./district-points";
import type { Lang } from "./types";

/**
 * The famous places of Nepal a profile cover can show (DulekoCover): real
 * photos of the five nearest the person's district, in turn. Every photo is from
 * Wikimedia Commons under a free licence that allows use in an app, and is
 * credited on the cover (tap the place name). The files live in
 * public/covers/, two sizes each: <id>-640.webp and <id>-1280.webp - wide
 * views, mostly panoramas, cropped to between 2:1 and 3.4:1 so the long,
 * thin cover still shows the whole place.
 */
export interface CoverPlace {
  id: string;
  name_en: string;
  name_ne: string;
  /** The district it is in (as nepal.ts spells it). */
  district: string;
  lat: number;
  lon: number;
  /** Where to centre the photo when the cover crops it, in percent across and down. */
  focus: [x: number, y: number];
  /** How far down the cover the sky reaches, 0 to 1 - stars only show above it at night. */
  sky: number;
  /** A town or a temple: lamps glow warm along the bottom at night. */
  lit?: boolean;
  /** The photographer, as Commons credits them. */
  author: string;
  /** e.g. "CC BY-SA 4.0". */
  license: string;
  /** The photo's page on Wikimedia Commons. */
  source: string;
}

const COMMONS = "https://commons.wikimedia.org/wiki/File:";

export const COVER_PLACES: CoverPlace[] = [
  {
    id: "tengboche",
    name_en: "Tengboche",
    name_ne: "तेङबोचे",
    district: "Solukhumbu",
    lat: 27.836,
    lon: 86.764,
    focus: [50, 50],
    sky: 0.2,
    lit: true,
    author: "Vyacheslav Argenberg",
    license: "CC BY 4.0",
    source: `${COMMONS}Tengboche,_Mountains_of_Nepal.jpg`,
  },
  {
    id: "patan",
    name_en: "Patan Durbar Square",
    name_ne: "पाटन दरबार क्षेत्र",
    district: "Lalitpur",
    lat: 27.6727,
    lon: 85.3253,
    focus: [50, 50],
    sky: 0.3,
    lit: true,
    author: "Roshan Raj Adhikari",
    license: "CC BY-SA 4.0",
    source: `${COMMONS}Patan_Durbar_Square_Panorama.jpg`,
  },
  {
    id: "annapurna",
    name_en: "Annapurna range",
    name_ne: "अन्नपूर्ण हिमशृङ्खला",
    district: "Kaski",
    lat: 28.4,
    lon: 83.9,
    focus: [50, 55],
    sky: 0.35,
    author: "Ali Sabbagh",
    license: "CC0",
    source: `${COMMONS}Snowy_Annapurna_Range_-_panorama.jpg`,
  },
  {
    id: "tilicho",
    name_en: "Tilicho Lake",
    name_ne: "तिलिचो ताल",
    district: "Manang",
    lat: 28.687,
    lon: 83.809,
    focus: [50, 50],
    sky: 0.3,
    author: "Solundir",
    license: "CC BY-SA 4.0",
    source: `${COMMONS}Lake_Tilicho_panorama.jpg`,
  },
  {
    id: "rara",
    name_en: "Rara Lake",
    name_ne: "रारा ताल",
    district: "Mugu",
    lat: 29.527,
    lon: 82.088,
    focus: [50, 50],
    sky: 0.3,
    author: "Nrik kiran",
    license: "CC BY-SA 4.0",
    source: `${COMMONS}Rara_Lake,_Nepal_U5A9689-Pano.jpg`,
  },
  {
    id: "boudhanath",
    name_en: "Boudhanath",
    name_ne: "बौद्धनाथ",
    district: "Kathmandu",
    lat: 27.7215,
    lon: 85.362,
    focus: [50, 45],
    sky: 0.35,
    lit: true,
    author: "Suyash.dwivedi",
    license: "CC BY-SA 4.0",
    source: `${COMMONS}Boudhanath_Buddhist_stup_panorama.jpg`,
  },
  {
    id: "swayambhu",
    name_en: "Swayambhunath",
    name_ne: "स्वयम्भूनाथ",
    district: "Kathmandu",
    lat: 27.7149,
    lon: 85.2904,
    focus: [50, 40],
    sky: 0.35,
    lit: true,
    author: "Bijaya2043",
    license: "CC BY-SA 4.0",
    source: `${COMMONS}Swayabhunath_Temple-IMG_5863.jpg`,
  },
  {
    id: "pashupati",
    name_en: "Pashupatinath",
    name_ne: "पशुपतिनाथ",
    district: "Kathmandu",
    lat: 27.7105,
    lon: 85.3488,
    focus: [50, 55],
    sky: 0.3,
    lit: true,
    author: "Nirmal Dulal",
    license: "CC BY-SA 4.0",
    source: `${COMMONS}Pashupatinath_Panorama_01.jpg`,
  },
  {
    id: "bhaktapur",
    name_en: "Nyatapola, Bhaktapur",
    name_ne: "न्यातपोल, भक्तपुर",
    district: "Bhaktapur",
    lat: 27.6716,
    lon: 85.4298,
    focus: [30, 45],
    sky: 0.3,
    lit: true,
    author: "Kp217c",
    license: "CC BY-SA 4.0",
    source: `${COMMONS}Nyatapola_Square_Panorama.jpg`,
  },
  {
    id: "kalinchowk",
    name_en: "Kalinchowk",
    name_ne: "कालिञ्चोक",
    district: "Dolakha",
    lat: 27.77,
    lon: 86.03,
    focus: [50, 50],
    sky: 0.3,
    author: "Bijaya2043",
    license: "CC BY-SA 4.0",
    source: `${COMMONS}Gaurishankar_Mountain_from_Kalinchowk-2.jpg`,
  },
  {
    id: "gosaikunda",
    name_en: "Gosaikunda",
    name_ne: "गोसाइँकुण्ड",
    district: "Rasuwa",
    lat: 28.083,
    lon: 85.417,
    focus: [50, 60],
    sky: 0.2,
    author: "Mohan K. Duwal",
    license: "CC BY-SA 4.0",
    source: `${COMMONS}Gosaikunda_and_Bhairab_Kunda_lake_(Panoroma).jpg`,
  },
  {
    id: "chitwan",
    name_en: "Chitwan National Park",
    name_ne: "चितवन राष्ट्रिय निकुञ्ज",
    district: "Chitwan",
    lat: 27.55,
    lon: 84.45,
    focus: [50, 50],
    sky: 0.3,
    author: "Nihaal Moktan",
    license: "CC BY-SA 4.0",
    source: `${COMMONS}A_Panoramic_view_of_Rapti_River_at_Chitwan_National_Park-2.jpg`,
  },
  {
    id: "janakpur",
    name_en: "Janaki Mandir, Janakpur",
    name_ne: "जानकी मन्दिर, जनकपुर",
    district: "Dhanusha",
    lat: 26.7307,
    lon: 85.9256,
    focus: [50, 45],
    sky: 0.35,
    lit: true,
    author: "Bijay chaurasia",
    license: "CC BY-SA 4.0",
    source: `${COMMONS}Janaki_Temple,_Janakpur-September_22,_2016-IMG_7493.jpg`,
  },
  {
    id: "gadhimai",
    name_en: "Gadhimai, Bara",
    name_ne: "गढीमाई, बारा",
    district: "Bara",
    lat: 27.05,
    lon: 85.0,
    focus: [50, 50],
    sky: 0.15,
    lit: true,
    author: "Rajesh Dhungana",
    license: "CC BY-SA 4.0",
    source: `${COMMONS}Gadhimai_Temple_Gadhimai_Kalaiya_Bara_Nepal_Rajesh_Dhungana_(12).jpg`,
  },
  {
    id: "ilam",
    name_en: "Ilam tea gardens",
    name_ne: "इलामको चियाबारी",
    district: "Ilam",
    lat: 26.9,
    lon: 88.0,
    focus: [50, 68],
    sky: 0.45,
    author: "Hari gurung77",
    license: "CC BY-SA 4.0",
    source: `${COMMONS}Antu_dada_iconic_tree_in_tea_garden.jpg`,
  },
  {
    id: "kanchenjunga",
    name_en: "Kanchenjunga",
    name_ne: "कञ्चनजङ्घा",
    district: "Taplejung",
    lat: 27.66,
    lon: 87.9,
    focus: [50, 45],
    sky: 0.3,
    author: "Bruno Rijsman",
    license: "CC BY 2.0",
    source: `${COMMONS}Kangchenjunga_Nepal.jpg`,
  },
  {
    id: "phewa",
    name_en: "Phewa Lake, Pokhara",
    name_ne: "फेवाताल, पोखरा",
    district: "Kaski",
    lat: 28.2096,
    lon: 83.9586,
    focus: [50, 50],
    sky: 0.3,
    author: "Ummidnp",
    license: "CC BY-SA 4.0",
    source: `${COMMONS}Phewa-See.jpg`,
  },
  {
    id: "poonhill",
    name_en: "Poon Hill",
    name_ne: "पुनहिल",
    district: "Myagdi",
    lat: 28.4,
    lon: 83.69,
    focus: [50, 50],
    sky: 0.35,
    author: "Thapaliyashreeram",
    license: "CC BY-SA 4.0",
    source: `${COMMONS}Poon_hill_view.jpg`,
  },
  {
    id: "gorkha",
    name_en: "Gorkha Durbar",
    name_ne: "गोरखा दरबार",
    district: "Gorkha",
    lat: 28.006,
    lon: 84.629,
    focus: [50, 35],
    sky: 0.3,
    lit: true,
    author: "Sonika Aryal",
    license: "CC BY-SA 4.0",
    source: `${COMMONS}Gorkha_Palace_2026_11.jpg`,
  },
  {
    id: "mustang",
    name_en: "Upper Mustang",
    name_ne: "माथिल्लो मुस्ताङ",
    district: "Mustang",
    lat: 29.1,
    lon: 83.9,
    focus: [50, 50],
    sky: 0.35,
    author: "Nabin K. Sapkota",
    license: "CC BY-SA 4.0",
    source: `${COMMONS}Annapurna_Conservation_Area_Mustang.jpg`,
  },
  {
    id: "lumbini",
    name_en: "Lumbini",
    name_ne: "लुम्बिनी",
    district: "Rupandehi",
    lat: 27.4696,
    lon: 83.2757,
    focus: [50, 35],
    sky: 0.3,
    lit: true,
    author: "Rangan Datta Wiki",
    license: "CC BY-SA 4.0",
    source: `${COMMONS}Lumbini_Maya_Devi_Temple_1.jpg`,
  },
  {
    id: "bardiya",
    name_en: "Bardiya National Park",
    name_ne: "बर्दिया राष्ट्रिय निकुञ्ज",
    district: "Bardiya",
    lat: 28.39,
    lon: 81.5,
    focus: [50, 30],
    sky: 0.15,
    author: "Sarojpandey",
    license: "CC BY-SA 4.0",
    source: `${COMMONS}Grassland_of_Bardia_National_Park.jpg`,
  },
  {
    id: "kakrebihar",
    name_en: "Kakrebihar, Surkhet",
    name_ne: "काँक्रेबिहार, सुर्खेत",
    district: "Surkhet",
    lat: 28.59,
    lon: 81.65,
    focus: [50, 38],
    sky: 0.15,
    author: "Janak Poudel",
    license: "CC BY-SA 4.0",
    source: `${COMMONS}Kakrebihar_21.jpg`,
  },
  {
    id: "phoksundo",
    name_en: "Phoksundo Lake",
    name_ne: "फोक्सुण्डो ताल",
    district: "Dolpa",
    lat: 29.2,
    lon: 82.95,
    focus: [50, 50],
    sky: 0.3,
    author: "Tannu 01",
    license: "CC BY-SA 4.0",
    source: `${COMMONS}Blues_of_Shey_Phoksundo.jpg`,
  },
  {
    id: "khaptad",
    name_en: "Khaptad",
    name_ne: "खप्तड",
    district: "Doti",
    lat: 29.37,
    lon: 81.13,
    focus: [50, 50],
    sky: 0.4,
    author: "Plamichhane",
    license: "CC BY-SA 4.0",
    source: `${COMMONS}Cloud_and_Nature.jpg`,
  },
  {
    id: "ghodaghodi",
    name_en: "Ghodaghodi Lake",
    name_ne: "घोडाघोडी ताल",
    district: "Kailali",
    lat: 28.687,
    lon: 80.946,
    focus: [50, 35],
    sky: 0.25,
    author: "Hopingyousuf",
    license: "CC BY-SA 4.0",
    source: `${COMMONS}Ghodaghodi_Tal,.jpg`,
  },
  {
    id: "shuklaphanta",
    name_en: "Shuklaphanta",
    name_ne: "शुक्लाफाँटा",
    district: "Kanchanpur",
    lat: 28.84,
    lon: 80.22,
    focus: [50, 78],
    sky: 0.3,
    author: "Megaurab09",
    license: "CC BY-SA 4.0",
    source: `${COMMONS}Barhasinghe_Swamp_Deer_Herd_Grazing_Near_A_Giant_Tree.jpg`,
  },
];

const RAD = Math.PI / 180;

/** Great-circle distance in kilometres. */
function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const a =
    Math.sin(((lat2 - lat1) * RAD) / 2) ** 2 +
    Math.cos(lat1 * RAD) * Math.cos(lat2 * RAD) * Math.sin(((lon2 - lon1) * RAD) / 2) ** 2;
  return 12_742 * Math.asin(Math.sqrt(a));
}

/** A small stable number from a string, so a person always gets the same pick. */
function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * The places a person's cover shows in turn (one a minute, round and round):
 * the `count` nearest their district. The ones in their own district come
 * first, starting from a different one for different people so a town's
 * covers don't all match, then the rest nearest first. None until they set
 * a district.
 */
export function coverPlacesFor(district: string | null | undefined, personId: string, count = 5): CoverPlace[] {
  if (!district) return [];
  const home = COVER_PLACES.filter((p) => p.district === district);
  const start = home.length > 0 ? hash(personId) % home.length : 0;
  const point = DISTRICT_POINTS[district];
  const rest = point
    ? COVER_PLACES.filter((p) => p.district !== district)
        .map((p) => ({ p, km: distanceKm(point[0], point[1], p.lat, p.lon) }))
        .sort((a, b) => a.km - b.km)
        .map(({ p }) => p)
    : [];
  return [...home.slice(start), ...home.slice(0, start), ...rest].slice(0, count);
}

export function coverPlaceName(place: CoverPlace, lang: Lang): string {
  return lang === "ne" ? place.name_ne : place.name_en;
}

export function coverPhotoUrl(place: CoverPlace, width: 640 | 1280): string {
  return `/covers/${place.id}-${width}.webp`;
}
