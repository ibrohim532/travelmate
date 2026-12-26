/** Demo ma'lumotlar: shaharlar va reyslar. Narx va vaqt masofadan hisoblanadi. */
export interface City {
  name: string;
  country: string;
  lat: number;
  lon: number;
  tz: number;
  about: string;
}

export const CITIES: Record<string, City> = {
  TAS: { name: 'Toshkent', country: 'O‘zbekiston', lat: 41.3, lon: 69.28, tz: 5, about: 'Chorsu bozori, keng xiyobonlar va naqshinkor metro bekatlari.' },
  SKD: { name: 'Samarqand', country: 'O‘zbekiston', lat: 39.65, lon: 66.96, tz: 5, about: 'Registon maydoni, Shohi Zinda va moviy gumbazlar.' },
  BHK: { name: 'Buxoro', country: 'O‘zbekiston', lat: 39.77, lon: 64.42, tz: 5, about: 'Ark qal’asi, Labi Hovuz va qadimiy savdo gumbazlari.' },
  UGC: { name: 'Urganch', country: 'O‘zbekiston', lat: 41.55, lon: 60.63, tz: 5, about: 'Xivaning Ichan qal’asiga eng yaqin aeroport.' },
  IST: { name: 'Istanbul', country: 'Turkiya', lat: 41.01, lon: 28.98, tz: 3, about: 'Bosfor bo‘yida sayr, Ayasofiya va Katta bozor.' },
  DXB: { name: 'Dubay', country: 'BAA', lat: 25.2, lon: 55.27, tz: 4, about: 'Burj Xalifa, sahro safari va qishda ham iliq dengiz.' },
  DOH: { name: 'Doha', country: 'Qatar', lat: 25.29, lon: 51.53, tz: 3, about: 'Islom san’ati muzeyi va Souq Waqif bozori.' },
  ICN: { name: 'Seul', country: 'Janubiy Koreya', lat: 37.56, lon: 126.98, tz: 9, about: 'Qirol saroylari, tungi bozorlar va zamonaviy mahallalar.' },
  LHR: { name: 'London', country: 'Buyuk Britaniya', lat: 51.5, lon: -0.12, tz: 0, about: 'Temza bo‘yi, bepul muzeylar va yashil bog‘lar.' },
};

const AIRLINES = [
  { number: 'HY-271', airline: 'Uzbekistan Airways', time: '07:30', factor: 1 },
  { number: 'US-105', airline: 'Silk Avia', time: '09:15', factor: 0.82 },
  { number: 'HY-273', airline: 'Uzbekistan Airways', time: '12:00', factor: 1.08 },
  { number: 'HH-701', airline: 'Qanot Sharq', time: '16:30', factor: 0.93 },
];

export const BUSINESS_ROWS = 3;
export const ROWS = 18;
export const BUSINESS_FACTOR = 2.4;

function distanceKm(a: City, b: City) {
  const rad = (d: number) => (d * Math.PI) / 180;
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

export function flightsFor(from: string, to: string) {
  if (!Object.hasOwn(CITIES, from) || !Object.hasOwn(CITIES, to) || from === to) return [];
  const a = CITIES[from];
  const b = CITIES[to];
  const km = distanceKm(a, b);
  return AIRLINES.map((f) => {
    const duration = Math.round(((km / 780) * 60 + 30) / 5) * 5;
    const [h, m] = f.time.split(':').map(Number);
    const total = h * 60 + m + duration + (b.tz - a.tz) * 60;
    const wrapped = ((total % 1440) + 1440) % 1440;
    const arrival = [Math.floor(wrapped / 60), wrapped % 60].map((n) => String(n).padStart(2, '0')).join(':');
    return {
      id: `${f.number}-${from}-${to}`,
      number: f.number,
      airline: f.airline,
      from,
      to,
      time: f.time,
      arrival,
      nextDay: total >= 1440,
      duration,
      price: Math.round(((250_000 + km * 950) * f.factor) / 10_000) * 10_000,
    };
  });
}

/** Reys uchib ketganmi (jo'nash shahri vaqti bo'yicha). */
export const departed = (from: string, date: string, time: string) =>
  Date.parse(`${date}T${time}:00Z`) - CITIES[from].tz * 3600_000 <= Date.now();

/** Toshkent vaqti bo'yicha bugungi sana. */
export const today = () => new Date(Date.now() + 5 * 3600_000).toISOString().slice(0, 10);
