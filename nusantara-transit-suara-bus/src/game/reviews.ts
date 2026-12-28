import { CHASSIS_SPECS, ROAD_TYPE_META } from './constants';
import { getCalendarDayInfo } from './calendar';
import {
  Bus,
  Driver,
  LegFacts,
  PassengerReview,
  ReviewFactSnapshot,
  ReviewPersona,
  ReviewSentiment,
  ReviewSubScores,
  Route,
  WeatherType,
} from './types';

export const MAX_STORED_REVIEWS = 150;

const PASSENGER_NAMES = [
  'Andi Pratama',
  'Siti Rahmawati',
  'Budi Santoso',
  'Dewi Lestari',
  'Rizky Ramadhan',
  'Nadia Putri',
  'Fajar Nugroho',
  'Rina Kartika',
  'Hendra Saputra',
  'Ayu Wulandari',
  'Dian Permata',
  'Arif Hidayat',
  'Mega Kusuma',
  'Yoga Mahendra',
  'Fitri Handayani',
  'Dimas Setiawan',
  'Larasati Wibowo',
  'Galih Kurniawan',
  'Intan Sari',
  'Bagus Prakoso',
  'Wulan Safitri',
  'Eko Wahyudi',
  'Tari Puspita',
  'Rendra Gunawan',
  'Salsa Maulida',
  'Bayu Wijaya',
  'Citra Maharani',
  'Irfan Hakim',
  'Putri Anggraini',
  'Taufik Ismail',
  'Novi Andriani',
  'Gilang Perkasa',
  'Vina Oktaviani',
  'Rehan Firmansyah',
  'Melati Purnama',
  'Joko Susilo',
  'Kiki Amelia',
  'Farhan Azizi',
  'Tiara Salsabila',
  'Dodi Kurnia',
  'Aulia Rahma',
  'Wahyu Utomo',
  'Yulia Astuti',
  'Agung Laksono',
  'Sinta Nurhayati',
  'Rama Aditya',
  'Bela Rosita',
  'Surya Darma',
  'Raka Mahesa',
  'Nisa Khairunnisa',
  'Teguh Santika',
  'Putu Arya',
  'Ni Luh Sari',
  'Made Wijaya',
  'Rizal Nasution',
  'Tania Siregar',
  'M. Ilham Akbar',
  'Hana Fauziah',
  'Yusuf Mansur',
  'Ratna Dewi',
  'Damar Wicaksono',
  'Cindy Natalia',
  'Kevin Tanoto',
  'Grace Manullang',
  'Daniel Sinaga',
  'Lia Puspitasari',
  'Fikri Maulana',
  'Zaskia Aulia',
  'Naufal Hakim',
  'Sekar Arum',
  'Bima Sakti',
  'Aldi Taher',
  'Siska Amelia',
  'Rico Fernandez',
  'Mila Karmila',
  'Hendri Gunadi',
  'Syarifah Aini',
  'Asep Sunandar',
  'Teten Suryadi',
  'Ujang Komara',
  'Dwi Lestari',
  'Tri Wahyuni',
  'Cahyo Purnomo',
  'Kurnia Sandi',
  'Mawar Melati',
  'Gerry Pratama',
  'Winda Sari',
  'Zainal Abidin',
  'Hadi Pranoto',
  'Rini Marlina',
];

export const PERSONA_META: Record<
  ReviewPersona,
  { label: string; badgeClass: string; weights: ReviewSubScores }
> = {
  pekerja: {
    label: 'Pekerja',
    badgeClass: 'bg-sky-50 text-[#0369A1] border-sky-200',
    weights: { punctuality: 0.3, comfort: 0.2, cleanliness: 0.14, driving: 0.2, value: 0.16 },
  },
  mahasiswa: {
    label: 'Mahasiswa',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    weights: { punctuality: 0.18, comfort: 0.18, cleanliness: 0.18, driving: 0.14, value: 0.32 },
  },
  keluarga: {
    label: 'Keluarga',
    badgeClass: 'bg-emerald-50 text-[#15803D] border-emerald-200',
    weights: { punctuality: 0.16, comfort: 0.24, cleanliness: 0.22, driving: 0.26, value: 0.12 },
  },
  wisatawan: {
    label: 'Wisatawan',
    badgeClass: 'bg-amber-50 text-[#B45309] border-amber-200',
    weights: { punctuality: 0.16, comfort: 0.28, cleanliness: 0.24, driving: 0.18, value: 0.14 },
  },
  pedagang: {
    label: 'Pedagang',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    weights: { punctuality: 0.28, comfort: 0.14, cleanliness: 0.14, driving: 0.18, value: 0.26 },
  },
};

const ALL_PERSONAS: ReviewPersona[] = [
  'pekerja',
  'mahasiswa',
  'keluarga',
  'wisatawan',
  'pedagang',
];

function clampScore(v: number): number {
  return Math.max(1, Math.min(5, Math.round(v)));
}

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function formatDelayText(minutes: number): string {
  const safe = Math.max(1, Math.round(minutes));
  if (safe < 60) return `${safe} menit`;
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return m === 0 ? `${h} jam` : `${h} jam ${m} menit`;
}

function formatClockText(minutesOfDay: number): string {
  const m = ((Math.floor(minutesOfDay) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

export function getDeparturePeriod(
  minutesOfDay: number
): ReviewFactSnapshot['departurePeriod'] {
  const h = (((minutesOfDay % 1440) + 1440) % 1440) / 60;
  if (h < 5) return 'dini_hari';
  if (h < 10.5) return 'pagi';
  if (h < 15) return 'siang';
  if (h < 18.5) return 'sore';
  return 'malam';
}

const DEPARTURE_LABEL: Record<ReviewFactSnapshot['departurePeriod'], string> = {
  dini_hari: 'dini hari',
  pagi: 'pagi',
  siang: 'siang',
  sore: 'sore',
  malam: 'malam',
};

const WEATHER_DESC: Record<WeatherType, string> = {
  cerah: 'cuaca cerah',
  hujan: 'hujan deras',
  kabut: 'kabut tebal',
  gelombang: 'gelombang tinggi',
};

export interface CreateTripReviewsParams {
  bus: Bus;
  route: Route;
  fromCityName: string;
  toCityName: string;
  driver?: Driver;
  hadBackupDriver: boolean;
  statsComfort: number;
  fare: number;
  competitorFare: number;
  passengers: number;
  day: number;
  arrivalMinutesOfDay: number;
  currentWeather: WeatherType;
  legFacts?: LegFacts;
}

export function createEmptyLegFacts(
  minutesOfDay: number,
  weather: WeatherType,
  driverStamina = 100
): LegFacts {
  return {
    startedAtMinutesOfDay: ((minutesOfDay % 1440) + 1440) % 1440,
    worstTraffic: 'lancar',
    weathersSeen: [weather],
    hadRestStop: false,
    restStopDelayMinutes: 0,
    hadRefuelStop: false,
    usedFerry: false,
    minDriverStamina: driverStamina,
    incidents: [],
  };
}

function getWorstWeather(weathers: WeatherType[]): WeatherType {
  if (weathers.includes('gelombang')) return 'gelombang';
  if (weathers.includes('kabut')) return 'kabut';
  if (weathers.includes('hujan')) return 'hujan';
  return 'cerah';
}

function computeSubScores(
  facts: ReviewFactSnapshot,
  persona: ReviewPersona,
  tier: PassengerReview['tier'],
  driver: Driver | undefined,
  incidentRepSum: number
): ReviewSubScores {
  const delayRatio = facts.delayMinutes / Math.max(30, facts.plannedMinutes);
  const badWeather =
    facts.weather === 'hujan' || facts.weather === 'kabut' || facts.weather === 'gelombang';

  // 1. Ketepatan waktu (murni dari selisih waktu tempuh nyata)
  let punctuality = 5;
  if (facts.delayMinutes <= 5 || delayRatio <= 0.05) {
    punctuality = 5;
  } else if (delayRatio <= 0.14 && facts.delayMinutes <= 25) {
    punctuality = 4;
  } else if (delayRatio <= 0.25 && facts.delayMinutes <= 55) {
    punctuality = badWeather || facts.traffic === 'macet' ? 3.5 : 3;
  } else if (delayRatio <= 0.42 && facts.delayMinutes <= 95) {
    punctuality = 2;
  } else {
    punctuality = 1;
  }

  // 2. Kebersihan (murni dari bus.cleanliness)
  let cleanliness = 5;
  if (facts.cleanliness >= 86) cleanliness = 5;
  else if (facts.cleanliness >= 72) cleanliness = 4;
  else if (facts.cleanliness >= 54) cleanliness = 3;
  else if (facts.cleanliness >= 36) cleanliness = 2;
  else cleanliness = 1;

  // 3. Kenyamanan kabin & kondisi teknis unit
  let comfortRaw = (facts.comfort - 32) / 14; // ~1.3 di comfort 50, ~4.7 di comfort 98
  if (facts.condition < 40) comfortRaw -= 1.6;
  else if (facts.condition < 60) comfortRaw -= 0.8;
  else if (facts.condition >= 88) comfortRaw += 0.35;
  if (facts.brakes < 45 || facts.tires < 45) comfortRaw -= 0.45;
  if (facts.oil < 40) comfortRaw -= 0.3;
  if (facts.drivingStyle === 'hemat') comfortRaw += 0.25;
  if (facts.drivingStyle === 'cepat') {
    comfortRaw -= persona === 'keluarga' ? 0.8 : 0.35;
  }
  if (tier === 'ekonomi' && facts.fareDiffPct <= -5) {
    // Ekspektasi lebih realistis saat naik ekonomi murah
    comfortRaw += 0.45;
  }
  if (tier === 'eksekutif' && facts.comfort < 82) {
    comfortRaw -= 0.45;
  }
  const comfort = clampScore(comfortRaw);

  // 4. Gaya mengemudi & keselamatan sopir
  let drivingRaw = driver ? 2.8 + (driver.safety / 100) * 1.65 + (driver.skill / 100) * 0.55 : 2.0;
  if (facts.drivingStyle === 'hemat') drivingRaw += 0.4;
  if (facts.drivingStyle === 'cepat') {
    if (persona === 'keluarga' || persona === 'wisatawan') drivingRaw -= 1.1;
    else if (driver && driver.safety >= 84 && facts.delayMinutes <= 10) drivingRaw -= 0.25;
    else drivingRaw -= 0.75;
  }
  if (facts.driverStamina < 28 && !facts.hadRestStop) drivingRaw -= 1.3;
  else if (facts.driverStamina < 42 && !facts.hadRestStop) drivingRaw -= 0.7;
  if (facts.hadRestStop) {
    // Penumpang menghargai keselamatan meski agak kesal bila molor parah
    drivingRaw += facts.delayMinutes > 70 ? 0.05 : 0.4;
  }
  if (facts.hadBackupDriver) drivingRaw += 0.35;
  if (incidentRepSum > 0) drivingRaw += Math.min(0.6, incidentRepSum * 0.2);
  if (incidentRepSum < 0) drivingRaw += Math.max(-1.4, incidentRepSum * 0.35);
  if (facts.brakes < 40) drivingRaw -= 0.6;
  const driving = clampScore(drivingRaw);

  // 5. Kesepadanan harga vs kualitas nyata & harga pesaing
  const serviceQuality = (comfort + cleanliness + punctuality + driving) / 4;
  let valueRaw = 4.0;
  if (facts.fareDiffPct <= -12) valueRaw = 5.0;
  else if (facts.fareDiffPct <= -6) valueRaw = 4.6;
  else if (facts.fareDiffPct <= 3) valueRaw = 4.0;
  else if (facts.fareDiffPct <= 10) valueRaw = 3.2;
  else if (facts.fareDiffPct <= 18) valueRaw = 2.2;
  else valueRaw = 1.4;

  // Sesuaikan dengan kualitas layanan nyata: mahal tapi sangat nyaman/bersih/tepat waktu masih dimaklumi
  valueRaw += (serviceQuality - 3.6) * 0.6;
  // Tapi jika bus kotor/telat padahal mahal, penumpang jauh lebih kecewa
  if (facts.fareDiffPct > 8 && (facts.cleanliness < 55 || facts.delayMinutes > 25)) {
    valueRaw -= 0.6;
  }
  const value = clampScore(valueRaw);

  return {
    punctuality: clampScore(punctuality),
    comfort,
    cleanliness,
    driving,
    value,
  };
}

function buildHighlights(facts: ReviewFactSnapshot, sub: ReviewSubScores): string[] {
  const tags: string[] = [];

  if (facts.delayMinutes <= 5) tags.push('Tepat waktu');
  else if (facts.delayMinutes >= 20) tags.push(`Telat ${formatDelayText(facts.delayMinutes)}`);
  else if (facts.delayMinutes >= 10) tags.push(`Molor ${Math.round(facts.delayMinutes)} mnt`);

  if (facts.cleanliness >= 85) tags.push('Kabin bersih');
  else if (facts.cleanliness < 50) tags.push('Perlu cuci');

  if (facts.fareDiffPct <= -7) tags.push(`Hemat ${Math.abs(facts.fareDiffPct)}%`);
  else if (facts.fareDiffPct >= 12) tags.push(`+${facts.fareDiffPct}% vs pesaing`);

  if (facts.condition < 50) {
    if (facts.brakes <= facts.tires && facts.brakes <= facts.oil) tags.push('Rem kurang pakem');
    else if (facts.tires <= facts.oil) tags.push('Ban aus');
    else tags.push('Mesin perlu servis');
  } else if (sub.comfort >= 4 && facts.condition >= 80) {
    tags.push('Armada nyaman');
  }

  if (facts.drivingStyle === 'cepat' && sub.driving <= 3) tags.push('Agak ngebut');
  else if (facts.drivingStyle === 'hemat' && sub.driving >= 4) tags.push('Sopir halus');

  if (facts.hadRestStop) tags.push('Istirahat rest area');
  if (facts.hadRefuelStop) tags.push('Singgah SPBU');
  if (facts.driverStamina < 38 && !facts.hadRestStop) tags.push('Sopir tampak lelah');
  if (facts.hadBackupDriver) tags.push('2 sopir bergantian');
  if (facts.hadIncident) tags.push('Ada kendala jalan');
  if (facts.usedFerry) tags.push('Lintas feri');
  if (facts.weather !== 'cerah') tags.push(WEATHER_DESC[facts.weather].replace(/^./, (c) => c.toUpperCase()));
  if (facts.traffic === 'macet') tags.push('Macet');

  return tags.slice(0, 4);
}

function pickVariant<T>(arr: readonly T[], _variantIndex: number, _persona: ReviewPersona): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function pickSeeded<T>(arr: readonly T[], seed: number): T {
  return arr[Math.abs(seed) % arr.length];
}

function buildFactGroundedComment(params: {
  persona: ReviewPersona;
  variantIndex?: number;
  rating: 1 | 2 | 3 | 4 | 5;
  sub: ReviewSubScores;
  facts: ReviewFactSnapshot;
  bus: Bus;
  chassisShortLabel: string;
  tier: PassengerReview['tier'];
  fromCityName: string;
  toCityName: string;
  roadType: Route['roadType'];
  driver?: Driver;
  incident?: { title: string; optionLabel: string; reputationDelta: number };
}): string {
  const {
    persona,
    variantIndex = 0,
    rating,
    sub,
    facts,
    bus,
    chassisShortLabel,
    tier,
    fromCityName,
    toCityName,
    roadType,
    driver,
    incident,
  } = params;

  type TaggedSentence = {
    topic: 'punctuality' | 'incident' | 'tech' | 'cleanliness' | 'driver' | 'fare' | 'extra' | 'closing';
    priority: number;
    text: string;
  };

  const candidates: TaggedSentence[] = [];
  const weights = PERSONA_META[persona].weights;
  const delayTxt = formatDelayText(facts.delayMinutes);
  const depTxt = DEPARTURE_LABEL[facts.departurePeriod];
  const shortDriver = driver ? driver.name.split(' ').slice(0, 2).join(' ') : '';
  const hasRealAirSus = bus.upgrades.suspension >= 3 || tier === 'eksekutif';
  const incidentLower = incident ? incident.title.toLowerCase() : '';
  const pv = <T,>(arr: readonly T[]) => pickVariant(arr, variantIndex, persona);

  // --- Topik 1: Ketepatan waktu & penyebab nyata ---
  const routeCtx = `perjalanan ${depTxt} ${fromCityName}–${toCityName}`;
  const causeParts: string[] = [];
  if (facts.traffic === 'macet') causeParts.push('macet di jalur');
  if (facts.weather === 'hujan') causeParts.push('hujan deras');
  if (facts.weather === 'kabut') causeParts.push('kabut tebal');
  if (facts.weather === 'gelombang') causeParts.push('gelombang tinggi saat penyeberangan');
  if (facts.hadRefuelStop) causeParts.push('singgah isi solar');
  if (facts.hadRestStop) causeParts.push('istirahat sopir di rest area');
  if (incident) causeParts.push(incidentLower);

  const causeSlice =
    variantIndex % 2 === 1 && causeParts.length > 2
      ? [causeParts[0], causeParts[causeParts.length - 1]]
      : causeParts.slice(0, 2);
  const causeText = causeSlice.length > 0 ? ` karena ${causeSlice.join(' dan ')}` : '';

  if (facts.delayMinutes <= 5) {
    if (rating >= 4) {
      candidates.push({
        topic: 'punctuality',
        priority: 85 + weights.punctuality * 100,
        text: pv([
          `Perjalanan ${depTxt} ${fromCityName}–${toCityName} tepat waktu sampai tujuan.`,
          `Naik ${chassisShortLabel} untuk ${routeCtx}, datang sesuai jadwal tanpa molor.`,
          `Sampai di ${toCityName} tepat waktu dari ${fromCityName}, mantap.`,
          `Jadwal ${fromCityName} ke ${toCityName} rapi, tiba pas sesuai estimasi.`,
          `Berangkat ${depTxt} dari ${fromCityName}, nyampe ${toCityName} tepat banget tanpa drama.`,
          `Alhamdulillah perjalanan ${routeCtx} lancar jaya, sesuai jam yang dijanjikan.`,
          `Cocok buat yang ngejar waktu, trip ${fromCityName}–${toCityName} akurat banget.`,
          `Pelayanan tepat waktu, dari ${fromCityName} menuju ${toCityName} mulus sampai terminal.`,
        ]),
      });
    } else {
      candidates.push({
        topic: 'punctuality',
        priority: 80 + weights.punctuality * 100,
        text: pv([
          `Dari sisi jadwal ${routeCtx} memang tepat waktu, tapi ada catatan penting lainnya.`,
          `Walau sampai di ${toCityName} tepat waktu, pengalaman perjalanannya masih banyak kurangnya.`,
          `Jam tiba di ${toCityName} sih oke, cuma beberapa hal lain masih perlu dibenahi.`,
          `Tepat waktu sampai tujuan, tapi sayang kenyamanan sepanjang jalan kurang maksimal.`,
        ]),
      });
    }
  } else if (facts.delayMinutes <= 20) {
    candidates.push({
      topic: 'punctuality',
      priority: 82 + weights.punctuality * 100,
      text:
        causeParts.length > 0
          ? pv([
              `Tiba di ${toCityName} agak mundur sekitar ${delayTxt}${causeText}, masih wajar.`,
              `Sampai tujuan telat tipis ${delayTxt}${causeText}, untung tidak terlalu parah.`,
              `Agak molor ${delayTxt} menuju ${toCityName}${causeText}, tapi masih bisa dimaklumi.`,
              `Sedikit terlambat ${delayTxt}${causeText}, secara umum tetap aman sampai tujuan.`,
            ])
          : pv([
              `Perjalanan ${fromCityName}–${toCityName} sedikit molor ${delayTxt} dari estimasi.`,
              `Datang di ${toCityName} mundur sekitar ${delayTxt} dari jadwal awal.`,
              `Telat sekitar ${delayTxt} dari jadwal, lumayan mepet buat lanjut aktivitas.`,
              `Estimasi meleset tipis ${delayTxt} di rute ${fromCityName}–${toCityName}.`,
            ]),
    });
  } else if (facts.delayMinutes <= 60) {
    candidates.push({
      topic: 'punctuality',
      priority: 92 + weights.punctuality * 100,
      text: pv([
        `Sayang perjalanan ${depTxt} ${fromCityName}–${toCityName} terlambat sekitar ${delayTxt}${causeText}.`,
        `Waktu tempuh ${fromCityName}–${toCityName} molor ${delayTxt}${causeText}, lumayan mengganggu rencana.`,
        `Mundur ${delayTxt} sampai ${toCityName}${causeText}, agak bikin gelisah di perjalanan.`,
        `Jadwal agak berantakan, tiba ${delayTxt} lebih lama${causeText}.`,
        `Perjalanan ${depTxt} lumayan ngaret (${delayTxt})${causeText}, semoga ke depan ada info lebih cepat.`,
      ]),
    });
  } else {
    candidates.push({
      topic: 'punctuality',
      priority: 96 + weights.punctuality * 100,
      text: pv([
        `Sangat kecewa, sampai di ${toCityName} molor parah (${delayTxt})${causeText}.`,
        `Telat ${delayTxt} menuju ${toCityName}${causeText}, benar-benar di luar ekspektasi.`,
        `Perjalanan ${depTxt} ini mundur jauh sampai ${delayTxt}${causeText}, bikin capek menunggu.`,
        `Ngaret sampai ${delayTxt}${causeText}, agenda saya di ${toCityName} jadi kacau semua.`,
        `Waktu tempuh membengkak ${delayTxt}${causeText}, asli bikin pegal duduk lama di jalan.`,
      ]),
    });
  }

  // --- Topik 2: Insiden nyata (jika benar-benar terjadi) ---
  if (incident) {
    if (incident.reputationDelta > 0) {
      candidates.push({
        topic: 'incident',
        priority: 72,
        text: pv([
          `Saat terjadi ${incidentLower}, penanganannya sigap (${incident.optionLabel.toLowerCase()}).`,
          `Walau sempat ada ${incidentLower}, kru cepat tanggap memilih ${incident.optionLabel.toLowerCase()}.`,
        ]),
      });
    } else if (incident.reputationDelta < 0) {
      candidates.push({
        topic: 'incident',
        priority: 76 + (persona === 'keluarga' || persona === 'wisatawan' ? 14 : 0),
        text: pv([
          `Kurang puas pas ada ${incidentLower}, keputusan "${incident.optionLabel}" bikin kurang nyaman.`,
          `Penanganan saat ${incidentLower} kurang meyakinkan, opsi "${incident.optionLabel}" terasa berisiko.`,
          `Sempat cemas waktu muncul ${incidentLower}, apalagi tetap dipilih "${incident.optionLabel}".`,
        ]),
      });
    } else {
      candidates.push({
        topic: 'incident',
        priority: 62,
        text: `Sempat ada ${incidentLower} di tengah jalan.`,
      });
    }
  }

  // --- Topik 3: Kondisi teknis (hindari mengulang komponen yang sudah disebut di insiden) ---
  const incidentMentionsBrake = incidentLower.includes('rem');
  const incidentMentionsTire = incidentLower.includes('ban');
  const incidentMentionsOil = incidentLower.includes('oli') || incidentLower.includes('mesin');

  const techIssue =
    facts.brakes < 45 && !incidentMentionsBrake
      ? pv([
          'remnya terasa kurang pakem di beberapa titik',
          'pengereman terasa agak dalam, perlu segera dicek di bengkel',
        ])
      : facts.tires < 45 && !incidentMentionsTire
      ? pv([
          'bannya terasa agak getar karena mulai aus',
          'kondisi ban sepertinya sudah tipis, getarannya terasa di kabin',
        ])
      : facts.oil < 40 && !incidentMentionsOil
      ? pv([
          'suara mesin terdengar agak kasar, sepertinya perlu ganti oli',
          'tarikan mesin terasa berat dan agak bising',
        ])
      : facts.condition < 50 && !(incidentMentionsBrake || incidentMentionsTire || incidentMentionsOil)
      ? pv([
          'kondisi armada terasa mulai lelah dan perlu servis bengkel',
          'performa unit terasa kurang prima, sudah waktunya masuk perawatan',
        ])
      : null;

  if (techIssue) {
    candidates.push({
      topic: 'tech',
      priority: 68 + weights.comfort * 100,
      text: `Secara teknis ${techIssue}.`,
    });
  }

  // --- Topik 4: Kebersihan & kenyamanan kabin (TIDAK pernah kontradiktif!) ---
  if (facts.cleanliness < 45) {
    candidates.push({
      topic: 'cleanliness',
      priority: 72 + weights.cleanliness * 100,
      text:
        facts.weather === 'hujan'
          ? pv([
              'Bodi dan kaca bus lumayan kotor kena cipratan hujan, tolong langsung dicuci setelah trip.',
              'Kabin kurang segar dan kaca luar kotor bekas hujan, perlu pembersihan menyeluruh.',
            ])
          : pv([
              'Kabin dan kaca bus kurang bersih, agak berdebu. Mohon lebih rajin dicuci.',
              'Sayang kebersihan bus kurang terjaga, debu di kaca dan kabin cukup mengganggu.',
              'Masuk ke kabin rasanya kurang nyaman karena agak kotor dan berdebu.',
            ]),
    });
  } else if (facts.cleanliness < 64) {
    candidates.push({
      topic: 'cleanliness',
      priority: 45 + weights.cleanliness * 100,
      text: 'Kebersihan kabin masih standar, tapi bodi luar sudah mulai agak berdebu.',
    });
  } else if (facts.cleanliness >= 86 && rating >= 3 && !techIssue) {
    if (hasRealAirSus && facts.comfort >= 80) {
      candidates.push({
        topic: 'cleanliness',
        priority: 55 + weights.comfort * 100,
        text:
          bus.chassisId.includes('double_decker') || bus.chassisId.includes('_sdd')
            ? pv([
                'Unit tingkatnya bersih, wangi, dan suspensinya empuk banget buat istirahat.',
                'Duduk di bus tingkat ini betah banget, kabin wangi dan bantingannya lembut.',
              ])
            : pv([
                'Kabinnya bersih, rapi, dan bantingannya empuk sepanjang jalan.',
                `Kondisi kabin ${bus.hullNumber} wangi dan suspensinya nyaman buat tidur.`,
              ]),
      });
    } else {
      candidates.push({
        topic: 'cleanliness',
        priority: 50 + weights.cleanliness * 100,
        text: pv([
          'Kabin dan kaca bus bersih banget, bikin betah duduk lama.',
          `Armada ${bus.hullNumber} terawat dan wangi pas naik dari ${fromCityName}.`,
          'Interiornya rapi dan bersih, terasa banget perawatannya.',
        ]),
      });
    }
  } else if (!techIssue && sub.comfort >= 4 && facts.condition >= 80 && rating >= 4) {
    if (hasRealAirSus && roadType === 'pegunungan') {
      candidates.push({
        topic: 'cleanliness',
        priority: 52 + weights.comfort * 100,
        text: 'Walau lewat jalur pegunungan berliku, suspensinya tetap terasa stabil.',
      });
    } else if (tier === 'eksekutif') {
      candidates.push({
        topic: 'cleanliness',
        priority: 50 + weights.comfort * 100,
        text: pv([
          'Kursi lega dan AC sejuk, cocok buat perjalanan jarak jauh.',
          'Ruang kaki lapang dan kabin nyaman sepanjang rute.',
        ]),
      });
    }
  }

  // --- Topik 5: Sopir & gaya mengemudi (murni dari data nyata) ---
  if (!driver) {
    candidates.push({
      topic: 'driver',
      priority: 65 + weights.driving * 100,
      text: 'Pengaturan kru terasa kurang siap.',
    });
  } else if (facts.driverStamina < 32 && !facts.hadRestStop) {
    candidates.push({
      topic: 'driver',
      priority: 68 + weights.driving * 100,
      text: pv([
        `${shortDriver} terlihat cukup lelah di jalan, sebaiknya beri istirahat atau tambah sopir cadangan.`,
        `Kru (${shortDriver}) tampak kelelahan mengemudi tanpa jeda, cukup mengkhawatirkan buat penumpang.`,
        `Demi keselamatan, tolong perhatikan jam istirahat ${shortDriver} yang kelihatan sangat capek.`,
      ]),
    });
  } else if (facts.drivingStyle === 'cepat') {
    if (persona === 'keluarga' || persona === 'wisatawan' || sub.driving <= 2) {
      candidates.push({
        topic: 'driver',
        priority: 66 + weights.driving * 100,
        text: pv([
          `Gaya bawa ${shortDriver} agak ngebut, bikin kurang tenang terutama di ${roadType === 'pegunungan' ? 'tanjakan/tikungan' : 'perjalanan'}.`,
          `Tarikan bus terasa terlalu agresif bersama ${shortDriver}, kurang nyaman untuk bersantai.`,
        ]),
      });
    } else if (facts.delayMinutes <= 10) {
      candidates.push({
        topic: 'driver',
        priority: 56 + weights.driving * 100,
        text: `${shortDriver} bawa busnya lumayan kencang, memang cepat sampai tapi agak terasa agresif.`,
      });
    }
  } else if (facts.hadRestStop && facts.delayMinutes <= 55) {
    candidates.push({
      topic: 'driver',
      priority: 58 + weights.driving * 100,
      text: `Apresiasi buat ${shortDriver} yang memilih menepi istirahat demi keselamatan penumpang.`,
    });
  } else if (facts.drivingStyle === 'hemat' && sub.driving >= 4 && rating >= 4) {
    if (facts.hadBackupDriver) {
      candidates.push({
        topic: 'driver',
        priority: 58 + weights.driving * 100,
        text: pv([
          `Mantap ada 2 sopir bergantian, ${shortDriver} bawanya halus dan tidak ugal-ugalan.`,
          `Ada kru cadangan jadi perjalanan tenang, cara bawa ${shortDriver} juga stabil.`,
        ]),
      });
    } else if (driver.rank === 'Senior' && driver.safety >= 85) {
      candidates.push({
        topic: 'driver',
        priority: 56 + weights.driving * 100,
        text: `Sopir seniornya (${shortDriver}) halus banget bawa bus, kerasa aman.`,
      });
    } else {
      candidates.push({
        topic: 'driver',
        priority: 54 + weights.driving * 100,
        text: pv([
          `${shortDriver} mengemudi santai dan aman, tidak bikin mabuk darat.`,
          `Cara mengemudi ${shortDriver} kalem dan tertib di jalan.`,
        ]),
      });
    }
  } else if (facts.hadBackupDriver && rating >= 4) {
    candidates.push({
      topic: 'driver',
      priority: 52 + weights.driving * 100,
      text: 'Enak ada sopir cadangan yang tukar kemudi, perjalanan jauh terasa lebih aman.',
    });
  }

  // --- Topik 6: Kesepadanan harga tiket (prioritas tinggi utk mahasiswa/pedagang & saat tarif ekstrem) ---
  if (facts.fareDiffPct >= 14) {
    if (rating <= 3) {
      candidates.push({
        topic: 'fare',
        priority: 72 + weights.value * 115 + (facts.fareDiffPct >= 20 ? 12 : 0),
        text: pv([
          `Harga tiketnya +${facts.fareDiffPct}% di atas PO lain, kurang sepadan dengan pengalaman kali ini.`,
          `Dengan tarif +${facts.fareDiffPct}% lebih mahal dari pesaing, kualitasnya belum sesuai harga.`,
          `Terasa kemahalan (+${facts.fareDiffPct}% vs PO lain) kalau layanan yang didapat masih seperti ini.`,
        ]),
      });
    } else {
      candidates.push({
        topic: 'fare',
        priority: 52 + weights.value * 100,
        text: `Tarif memang lebih tinggi (+${facts.fareDiffPct}%), tapi untungnya layanan masih cukup baik.`,
      });
    }
  } else if (facts.fareDiffPct >= 6 && sub.value <= 3) {
    candidates.push({
      topic: 'fare',
      priority: 56 + weights.value * 105,
      text: pv([
        `Harganya sedikit di atas rata-rata pesaing (+${facts.fareDiffPct}%), harapannya fasilitas bisa lebih ditingkatkan.`,
        `Selisih tarif +${facts.fareDiffPct}% lumayan terasa, semoga ke depan sebanding dengan fasilitasnya.`,
      ]),
    });
  } else if (facts.fareDiffPct <= -8 && rating >= 3) {
    candidates.push({
      topic: 'fare',
      priority: 62 + weights.value * 110,
      text: pv([
        `Harga tiket lebih hemat ${Math.abs(facts.fareDiffPct)}% dibanding PO sebelah, worth it banget.`,
        `Tarifnya bersahabat (${Math.abs(facts.fareDiffPct)}% lebih murah dari pesaing), ramah di kantong.`,
      ]),
    });
  } else if (rating >= 4 && facts.fareDiffPct <= 3) {
    candidates.push({
      topic: 'fare',
      priority: 30 + weights.value * 60,
      text: facts.seasonBadge
        ? `Tarif masih wajar untuk musim ${facts.seasonBadge.toLowerCase()}.`
        : pv([
            'Harga tiket sepadan dan bersaing dengan PO lain.',
            'Tarifnya pas di kantong sesuai layanan yang diberikan.',
          ]),
    });
  }

  // --- Topik 7: Detail tambahan nyata (Layanan Kabin / Basuri / Feri / Musim) ---
  const activeServicePhrases: string[] = [];
  if (bus.services?.wifi === true) {
    activeServicePhrases.push(
      pv([
        'WiFi kabinnya jalan lancar sepanjang rute, lumayan banget buat kerja atau scroll medsos.',
        'Senang ada WiFi gratis di dalam bus, sinyal stabil jadi perjalanan nggak terasa lama.',
        'Fasilitas WiFi-nya ngebantu banget selama trip, mantap!',
      ])
    );
  }
  if (bus.services?.snackWater === true) {
    activeServicePhrases.push(
      pv([
        'Dapat snack box dan air mineral gratis, lumayan buat ganjel perut di jalan.',
        'Bonus snack & minumannya rapi dan enak, perhatian kecil yang bikin senang.',
      ])
    );
  }
  if (bus.services?.powerOutlet === true) {
    activeServicePhrases.push(
      pv([
        'Colokan USB dan stopkontak di kursi aktif semua, HP aman nggak lowbat.',
        'Port charger di tiap baris jalan normal, praktis banget buat perjalanan jauh.',
      ])
    );
  }
  if (bus.services?.entertainment === true) {
    activeServicePhrases.push(
      pv([
        'TV LED dan hiburannya bikin suasana kabin nggak membosankan.',
        'Pilihan film & musik di layar kabin lumayan menghibur sepanjang perjalanan.',
      ])
    );
  }
  if (bus.services?.blanketPillow === true) {
    activeServicePhrases.push(
      pv([
        'Bantal dan selimutnya bersih dan hangat, tidur di jalan jadi pulas.',
        'Selimut tebal plus bantal empuk bikin badan nggak pegal pas sampai.',
      ])
    );
  }
  if (bus.services?.toilet === true) {
    activeServicePhrases.push(
      pv([
        'Ada toilet bersih di dalam bus plus air hangat, sangat membantu buat perjalanan jauh.',
        'Toilet kabin terawat dan nggak bau, nyaman banget buat penumpang keluarga.',
      ])
    );
  }

  if (activeServicePhrases.length > 0 && rating >= 3) {
    candidates.push({
      topic: 'extra',
      priority: 54 + weights.comfort * 55,
      text: pick(activeServicePhrases),
    });
  } else if (
    rating >= 4 &&
    bus.hornStyle === 'basuri' &&
    (persona === 'keluarga' || persona === 'mahasiswa' || persona === 'wisatawan')
  ) {
    candidates.push({
      topic: 'extra',
      priority: 42,
      text: pv([
        'Bonus klakson Basurinya bikin suasana perjalanan makin seru.',
        'Anak-anak senang banget dengar telolet Basuri pas keluar terminal.',
        'Irama Basurinya khas banget, berasa naik bus wisata.',
      ]),
    });
  } else if (facts.usedFerry && facts.weather === 'gelombang') {
    candidates.push({
      topic: 'extra',
      priority: 50,
      text: pv([
        'Penyeberangan feri sempat agak goyang karena ombak, tapi aman terkendali.',
        'Ombak selat lumayan terasa waktu di kapal, untung kru tetap tenang mengawal.',
      ]),
    });
  } else if (facts.seasonBadge && rating >= 4) {
    candidates.push({
      topic: 'extra',
      priority: 36,
      text: pv([
        `Pas musim ${facts.seasonBadge.toLowerCase()} biasanya ribet, tapi kali ini terasa tertib.`,
        `Lumayan tenang meski lagi ramai ${facts.seasonBadge.toLowerCase()}.`,
      ]),
    });
  }

  // Urutkan berdasarkan prioritas persona (selalu jaga maksimal 4 kalimat)
  const sorted = [...candidates].sort((a, b) => b.priority - a.priority);
  const selected = sorted.slice(0, 4);

  // Kembalikan ke urutan cerita yang natural
  const narrativeOrder: Record<TaggedSentence['topic'], number> = {
    punctuality: 1,
    incident: 2,
    tech: 3,
    cleanliness: 4,
    driver: 5,
    fare: 6,
    extra: 7,
    closing: 8,
  };
  selected.sort((a, b) => narrativeOrder[a.topic] - narrativeOrder[b.topic]);

  // Penutup bervariasi agar tidak terasa seperti template yang sama
  if (selected.length <= 1) {
    if (rating >= 4) {
      selected.push({
        topic: 'closing',
        priority: 1,
        text: pv([
          'Puas dengan pelayanannya, siap naik lagi.',
          'Pengalaman yang menyenangkan, bakal jadi langganan di rute ini.',
          'Rekomendasi buat teman atau keluarga yang mau ke tujuan yang sama.',
          'Pertahankan terus kualitasnya ya, sukses buat tim!',
          'Next trip pasti pesan armada ini lagi.',
          'Overall sangat memuaskan, bintang layak buat PO ini.',
        ]),
      });
    } else if (rating === 3) {
      selected.push({
        topic: 'closing',
        priority: 1,
        text: pv([
          'Secara keseluruhan cukup lumayan, masih ada ruang perbaikan.',
          'Cukup oke buat sesekali naik, semoga ke depan makin rapi.',
          'Standar lah ya, nggak buruk tapi juga belum istimewa.',
          'Masih bisa diterima, mudah-mudahan trip berikutnya lebih nyaman.',
        ]),
      });
    } else {
      selected.push({
        topic: 'closing',
        priority: 1,
        text: pv([
          'Mohon dievaluasi lagi biar ke depannya lebih nyaman.',
          'Semoga masukan ini benar-benar ditindaklanjuti manajemen.',
          'Kalau tidak ada perbaikan, mungkin lain kali saya coba PO lain.',
          'Tolong lebih diperhatikan lagi standar layanan buat penumpang.',
        ]),
      });
    }
  }

  return selected.map((s) => s.text).join(' ');
}

export function generateTripReviews(params: CreateTripReviewsParams): PassengerReview[] {
  const {
    bus,
    route,
    fromCityName,
    toCityName,
    driver,
    hadBackupDriver,
    statsComfort,
    fare,
    competitorFare,
    passengers,
    day,
    arrivalMinutesOfDay,
    currentWeather,
    legFacts,
  } = params;

  const spec = CHASSIS_SPECS[bus.chassisId];
  const cal = getCalendarDayInfo(day);
  const safeFacts = legFacts ?? createEmptyLegFacts(arrivalMinutesOfDay - bus.legElapsedMinutes, currentWeather, driver?.stamina ?? 85);

  const weather = getWorstWeather([...safeFacts.weathersSeen, currentWeather]);
  const delayMinutes = Math.round(bus.legElapsedMinutes - bus.legPlannedMinutes);
  const fareDiffPct = Math.round(((fare - competitorFare) / Math.max(10_000, competitorFare)) * 100);
  const lastIncident = safeFacts.incidents[safeFacts.incidents.length - 1];
  const incidentRepSum = safeFacts.incidents.reduce((sum, i) => sum + i.reputationDelta, 0);

  const factSnapshot: ReviewFactSnapshot = {
    delayMinutes,
    elapsedMinutes: Math.round(bus.legElapsedMinutes),
    plannedMinutes: Math.round(bus.legPlannedMinutes),
    cleanliness: Math.round(bus.cleanliness),
    condition: Math.round(bus.condition),
    tires: Math.round(bus.components.tires),
    brakes: Math.round(bus.components.brakes),
    oil: Math.round(bus.components.oil),
    comfort: Math.round(statsComfort),
    fare,
    competitorFare,
    fareDiffPct,
    drivingStyle: bus.drivingStyle ?? 'normal',
    driverStamina: Math.round(Math.min(safeFacts.minDriverStamina, driver?.stamina ?? 80)),
    weather,
    traffic: safeFacts.worstTraffic,
    hadRestStop: safeFacts.hadRestStop,
    hadRefuelStop: safeFacts.hadRefuelStop,
    hadIncident: safeFacts.incidents.length > 0,
    incidentTitle: lastIncident?.title,
    hadBackupDriver,
    usedFerry: safeFacts.usedFerry || route.roadType === 'feri',
    suspensionLevel: bus.upgrades.suspension,
    seasonBadge: cal.season !== 'normal' ? cal.badgeLabel : undefined,
    departurePeriod: getDeparturePeriod(safeFacts.startedAtMinutesOfDay),
  };

  // Jumlah ulasan realistis berdasarkan jumlah penumpang per trip
  const reviewCount = passengers >= 36 ? 2 : 1;
  const usedNames = new Set<string>();
  const usedPersonas = new Set<ReviewPersona>();
  const reviews: PassengerReview[] = [];

  for (let i = 0; i < reviewCount; i++) {
    let persona = pick(ALL_PERSONAS);
    if (usedPersonas.has(persona)) {
      persona = ALL_PERSONAS.find((p) => !usedPersonas.has(p)) ?? persona;
    }
    usedPersonas.add(persona);

    let passengerName = pick(PASSENGER_NAMES);
    if (usedNames.has(passengerName)) {
      passengerName = PASSENGER_NAMES.find((n) => !usedNames.has(n)) ?? passengerName;
    }
    usedNames.add(passengerName);

    const subScores = computeSubScores(factSnapshot, persona, spec.tier, driver, incidentRepSum);
    const w = PERSONA_META[persona].weights;
    const weightedAvg =
      subScores.punctuality * w.punctuality +
      subScores.comfort * w.comfort +
      subScores.cleanliness * w.cleanliness +
      subScores.driving * w.driving +
      subScores.value * w.value;
    const rating = Math.max(1, Math.min(5, Math.round(weightedAvg))) as 1 | 2 | 3 | 4 | 5;
    const sentiment: ReviewSentiment =
      rating >= 4 ? 'positif' : rating === 3 ? 'netral' : 'negatif';

    const comment = buildFactGroundedComment({
      persona,
      variantIndex: i,
      rating,
      sub: subScores,
      facts: factSnapshot,
      bus,
      chassisShortLabel: spec.shortLabel,
      tier: spec.tier,
      fromCityName,
      toCityName,
      roadType: route.roadType,
      driver,
      incident: lastIncident,
    });

    const highlights = buildHighlights(factSnapshot, subScores);
    if (bus.services?.wifi === true && highlights.length < 5) highlights.push('WiFi aktif');
    else if (bus.services?.toilet === true && highlights.length < 5) highlights.push('Ada toilet');
    else if (bus.services?.snackWater === true && highlights.length < 5) highlights.push('Snack gratis');
    else if (bus.services?.blanketPillow === true && highlights.length < 5) highlights.push('Selimut hangat');

    reviews.push({
      id: `rev-${day}-${Math.floor(arrivalMinutesOfDay)}-${bus.id}-${i}-${Math.random().toString(36).slice(2, 6)}`,
      day,
      timeText: formatClockText(arrivalMinutesOfDay),
      dateText: cal.shortDate,
      passengerName,
      persona,
      busId: bus.id,
      busHullNumber: bus.hullNumber,
      busName: bus.name,
      chassisName: spec.name,
      tier: spec.tier,
      routeId: route.id,
      routeLabel: `${fromCityName} → ${toCityName}`,
      fromCityName,
      toCityName,
      distanceKm: route.distanceKm,
      roadType: route.roadType,
      driverName: driver?.name ?? 'Tanpa Sopir',
      driverRank: driver?.rank ?? 'Tanpa Sopir',
      rating,
      subScores,
      sentiment,
      comment,
      highlights,
      facts: factSnapshot,
      isNew: true,
    });
  }

  return reviews;
}

export interface ReviewReplyOption {
  tone: NonNullable<PassengerReview['replyTone']>;
  label: string;
  text: string;
  reputationBonus: number;
}

export function getContextualReplyOptions(review: PassengerReview): ReviewReplyOption[] {
  const firstName = review.passengerName.split(' ')[0];
  const f = review.facts;
  const seed = hashString(review.id);
  const roadLabel = ROAD_TYPE_META[review.roadType].label;
  const shortDriver = review.driverName.split(' ').slice(0, 2).join(' ');

  if (review.rating >= 4) {
    return [
      {
        tone: 'apresiasi',
        label: 'Terima Kasih Hangat',
        text: pickSeeded(
          [
            `Terima kasih banyak Kak ${firstName} atas bintang ${review.rating}-nya di rute ${review.routeLabel}! Senang sekali perjalanan bersama ${review.busHullNumber} memuaskan.`,
            `Halo Kak ${firstName}, apresiasi yang luar biasa! Terima kasih sudah mempercayakan rute ${review.routeLabel} bersama armada ${review.busHullNumber}.`,
            `Mantap Kak ${firstName}, terima kasih ulasan bintang ${review.rating}-nya. Semoga selalu jadi teman perjalanan favorit di ${review.routeLabel}!`,
          ],
          seed
        ),
        reputationBonus: 0,
      },
      {
        tone: 'apresiasi',
        label: 'Sampaikan ke Kru',
        text: pickSeeded(
          [
            `Terima kasih Kak ${firstName}! Pujian ini langsung kami teruskan ke ${shortDriver} dan tim pool supaya semangat menjaga pelayanan.`,
            `Senang membacanya Kak ${firstName}. Masukan positifnya jadi motivasi besar buat ${shortDriver} di jalur ${roadLabel}.`,
            `Apresiasi Kak ${firstName} sudah kami sampaikan ke kru ${review.busHullNumber} (${shortDriver}). Sehat & sukses selalu ya!`,
          ],
          seed + 1
        ),
        reputationBonus: 0,
      },
      {
        tone: 'apresiasi',
        label: 'Balas Ramah & Ajak Lagi',
        text: pickSeeded(
          [
            `Sampai jumpa di perjalanan berikutnya Kak ${firstName}! Kami siap melayani rute ${review.routeLabel} dengan kondisi armada terbaik.`,
            `Ditunggu trip selanjutnya Kak ${firstName}! Jangan ragu kabari kami kalau ada saran fasilitas kabin biar makin nyaman.`,
            `Terima kasih sudah jadi bagian dari pelanggan setia kami, Kak ${firstName}. Aman & nyaman selalu di setiap perjalanan!`,
          ],
          seed + 2
        ),
        reputationBonus: 0,
      },
      {
        tone: 'apresiasi',
        label: 'Fokus Kenyamanan Armada',
        text: pickSeeded(
          [
            `Syukurlah Kak ${firstName} merasa nyaman di ${review.chassisName} (${review.busHullNumber}). Kami terus rawat kabin & fasilitas demi kepuasan penumpang.`,
            `Terima kasih Kak ${firstName}! Kami komitmen menjaga kebersihan, ketepatan waktu, dan kenyamanan kabin di seluruh trayek ${review.routeLabel}.`,
          ],
          seed + 3
        ),
        reputationBonus: 0,
      },
    ];
  }

  const options: ReviewReplyOption[] = [];

  if (f.delayMinutes > 15) {
    options.push({
      tone: 'permintaan_maaf',
      label: 'Maaf atas Keterlambatan',
      text: pickSeeded(
        [
          `Mohon maaf sekali Kak ${firstName} atas keterlambatan ${formatDelayText(f.delayMinutes)} pada trip ${review.routeLabel}. Kami evaluasi jadwal & koordinasi jalur agar tidak terulang.`,
          `Maaf atas waktu tunggu yang molor ${formatDelayText(f.delayMinutes)}, Kak ${firstName}. Masukan ini langsung kami tindak lanjuti bersama tim operasional.`,
          `Kami turut menyesal perjalanan ${review.routeLabel} mundur ${formatDelayText(f.delayMinutes)}, Kak ${firstName}. Semoga trip berikutnya lebih tepat waktu.`,
        ],
        seed
      ),
      reputationBonus: 0.15,
    });
  }

  if (f.cleanliness < 60) {
    options.push({
      tone: 'tindak_lanjut',
      label: 'Jadwalkan Cuci Armada',
      text: pickSeeded(
        [
          `Terima kasih koreksinya Kak ${firstName}. Unit ${review.busHullNumber} segera kami jadwalkan pencucian kabin & bodi menyeluruh di pool sebelum berangkat lagi.`,
          `Mohon maaf soal kebersihan kabin, Kak ${firstName}. Tim kebersihan pool langsung kami instruksikan deep-clean unit ${review.busHullNumber}.`,
          `Catatan Kak ${firstName} kami terima dengan serius. Kebersihan kaca & interior ${review.busHullNumber} jadi prioritas pembenahan hari ini.`,
        ],
        seed + 1
      ),
      reputationBonus: 0.15,
    });
  }

  if (f.condition < 55) {
    options.push({
      tone: 'tindak_lanjut',
      label: 'Periksa di Bengkel',
      text: pickSeeded(
        [
          `Mohon maaf atas ketidaknyamanannya Kak ${firstName}. Unit ${review.busHullNumber} langsung kami tarik ke bengkel untuk cek rem, ban, dan oli mesin.`,
          `Terima kasih sudah mengingatkan Kak ${firstName}. Keselamatan nomor satu — tim mekanik segera menservis penuh ${review.busHullNumber}.`,
        ],
        seed + 2
      ),
      reputationBonus: 0.15,
    });
  }

  if (f.fareDiffPct > 8) {
    options.push({
      tone: 'permintaan_maaf',
      label: 'Evaluasi Tarif Tiket',
      text: pickSeeded(
        [
          `Terima kasih masukannya Kak ${firstName}. Soal tarif rute ${review.routeLabel}, kami pertimbangkan penyesuaian harga sekaligus peningkatan fasilitas kabin.`,
          `Catatan harga dari Kak ${firstName} sangat berarti. Kami berkomitmen agar tarif ${review.routeLabel} semakin sepadan dengan pengalaman yang dirasakan.`,
        ],
        seed + 3
      ),
      reputationBonus: 0.12,
    });
  }

  // Selalu lengkapi agar minimal ada 3–4 variasi balasan realistis
  const generalOptions: ReviewReplyOption[] = [
    {
      tone: 'permintaan_maaf',
      label: 'Minta Maaf & Evaluasi',
      text: pickSeeded(
        [
          `Mohon maaf Kak ${firstName} bila perjalanan ${review.routeLabel} belum sesuai ekspektasi. Semua catatan Anda kami bahas pada evaluasi harian tim.`,
          `Terima kasih sudah jujur menyampaikan ulasan, Kak ${firstName}. Kami terus berbenah agar perjalanan bersama ${review.busHullNumber} jauh lebih nyaman.`,
        ],
        seed + 4
      ),
      reputationBonus: 0.12,
    },
    {
      tone: 'tindak_lanjut',
      label: 'Briefing Ulang Kru',
      text: pickSeeded(
        [
          `Masukan Kak ${firstName} mengenai perjalanan bersama ${shortDriver} segera kami jadikan bahan briefing keselamatan & pelayanan kru.`,
          `Kami siap meninjau ulang standar mengemudi dan komunikasi kru di jalur ${roadLabel}. Terima kasih koreksinya, Kak ${firstName}.`,
        ],
        seed + 5
      ),
      reputationBonus: 0.14,
    },
    {
      tone: 'tindak_lanjut',
      label: 'Tingkatkan Fasilitas Kabin',
      text: pickSeeded(
        [
          `Terima kasih sarannya Kak ${firstName}. Kami sedang merencanakan peningkatan fasilitas kabin (WiFi, hiburan & kenyamanan kursi) di armada ${review.busHullNumber}.`,
          `Kami mengerti harapan Kak ${firstName}. Bertahap seluruh unit rute ${review.routeLabel} akan kami lengkapi layanan kabin yang lebih memadai.`,
        ],
        seed + 6
      ),
      reputationBonus: 0.12,
    },
  ];

  for (const extra of generalOptions) {
    if (options.length >= 4) break;
    if (!options.some((o) => o.label === extra.label)) {
      options.push(extra);
    }
  }

  return options.slice(0, 4);
}

export function computeReviewSummary(reviews: PassengerReview[]) {
  if (reviews.length === 0) {
    return {
      total: 0,
      avgRating: 0,
      positiveCount: 0,
      neutralCount: 0,
      negativeCount: 0,
      unreadCount: 0,
      distribution: [5, 4, 3, 2, 1].map((stars) => ({ stars, count: 0, pct: 0 })),
      avgSub: { punctuality: 0, comfort: 0, cleanliness: 0, driving: 0, value: 0 },
    };
  }

  const total = reviews.length;
  let sumRating = 0;
  let positiveCount = 0;
  let neutralCount = 0;
  let negativeCount = 0;
  let unreadCount = 0;
  const starCounts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  const subSum = { punctuality: 0, comfort: 0, cleanliness: 0, driving: 0, value: 0 };

  for (const r of reviews) {
    sumRating += r.rating;
    starCounts[r.rating] = (starCounts[r.rating] ?? 0) + 1;
    if (r.sentiment === 'positif') positiveCount += 1;
    else if (r.sentiment === 'netral') neutralCount += 1;
    else negativeCount += 1;
    if (r.isNew) unreadCount += 1;
    subSum.punctuality += r.subScores.punctuality;
    subSum.comfort += r.subScores.comfort;
    subSum.cleanliness += r.subScores.cleanliness;
    subSum.driving += r.subScores.driving;
    subSum.value += r.subScores.value;
  }

  return {
    total,
    avgRating: +(sumRating / total).toFixed(2),
    positiveCount,
    neutralCount,
    negativeCount,
    unreadCount,
    distribution: [5, 4, 3, 2, 1].map((stars) => ({
      stars,
      count: starCounts[stars],
      pct: Math.round((starCounts[stars] / total) * 100),
    })),
    avgSub: {
      punctuality: +(subSum.punctuality / total).toFixed(1),
      comfort: +(subSum.comfort / total).toFixed(1),
      cleanliness: +(subSum.cleanliness / total).toFixed(1),
      driving: +(subSum.driving / total).toFixed(1),
      value: +(subSum.value / total).toFixed(1),
    },
  };
}
