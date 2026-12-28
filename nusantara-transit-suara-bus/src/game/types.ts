export type IslandName =
  | 'Sumatera'
  | 'Jawa'
  | 'Bali'
  | 'Nusa Tenggara'
  | 'Kalimantan'
  | 'Sulawesi'
  | 'Maluku & Papua';

export type RoadType = 'tol' | 'nasional' | 'pegunungan' | 'feri';

export type BusTier = 'ekonomi' | 'menengah' | 'eksekutif';

export type ChassisId =
  // Bawaan
  | 'ekonomi'
  | 'hdd'
  | 'shd'
  | 'double_decker'
  // +10 Ekonomi
  | 'eko_ak240_bumel'
  | 'eko_of917_medium'
  | 'eko_gb150_laksana'
  | 'eko_isuzu_lt134'
  | 'eko_canter_espacio'
  | 'eko_ak8_nucleus'
  | 'eko_oh1526_nonac'
  | 'eko_ak240_sr3'
  | 'eko_rk280_patas'
  | 'eko_rg_euro4'
  // +10 Menengah
  | 'men_of1623_patas'
  | 'men_rk280_jetbus_hd'
  | 'men_rn285_sr3'
  | 'men_rm280_abs'
  | 'men_oh1626_jetbus'
  | 'men_oh1626_avante'
  | 'men_oh1626_sr3'
  | 'men_golden_dragon'
  | 'men_rm280_shd'
  | 'men_oh1626_mhd'
  // +10 Eksekutif
  | 'eks_scania_k360_hd'
  | 'eks_oh1836_mhd'
  | 'eks_volvo_b8r_shd'
  | 'eks_scania_k360_suite'
  | 'eks_o500rs_1836_uhd'
  | 'eks_volvo_b11r_tronton'
  | 'eks_scania_k410_tronton'
  | 'eks_o500rsd_2445_uhd'
  | 'eks_scania_k410_sdd'
  | 'eks_o500rsd_2445_sdd';

export type BusStatus =
  | 'siap'
  | 'berjalan'
  | 'feri'
  | 'isi_bbm'
  | 'istirahat'
  | 'gangguan'
  | 'perbaikan';

export type ActiveTab = 'peta' | 'terminal' | 'armada' | 'bengkel' | 'karyawan' | 'rute' | 'ulasan' | 'keuangan';

export type GamePhase = 'START' | 'PLAYING';

export type SimulationSpeed = 0 | 1 | 2 | 4;

export interface Point {
  x: number;
  y: number;
}

export interface City {
  id: string;
  name: string;
  island: IslandName;
  x: number;
  y: number;
  marketSize: number; // 1 - 5
  hasMajorWorkshop: boolean;
  labelOffset?: { dx: number; dy: number; anchor?: 'start' | 'middle' | 'end' };
}

export interface Route {
  id: string;
  fromCityId: string;
  toCityId: string;
  distanceKm: number;
  roadType: RoadType;
  tollFee: number; // rupiah per trip
  ferryFee: number; // rupiah per trip
  dailyDemand: number; // avg passengers per trip potential
  recommendedFare: number; // rupiah per passenger
  unlockCost: number;
  defaultUnlocked?: boolean;
  waypoints: Point[]; // full polyline from fromCity -> toCity
  ferrySegmentIndices?: [number, number]; // primary segment range rendered as ferry
  ferrySegments?: [number, number][]; // optional multi-strait ferry segments (e.g. Selat Sunda + Selat Bali)
  routeCheckpoints?: string[]; // optional ordered checkpoints aligned with waypoints
  crossingNames?: string[]; // optional names of straits/seas crossed (e.g. ['Selat Sunda', 'Selat Bali'])
}

export interface RouteRuntimeState {
  routeId: string;
  unlocked: boolean;
  fare: number;
  autoLoop: boolean;
  scheduleEnabled?: boolean;
  departureTimes?: string[]; // format "HH:mm" terurut, contoh: ["06:00", "12:00", "18:00"]
}

export interface ChassisSpec {
  id: ChassisId;
  tier: BusTier;
  isDoubleDeck?: boolean;
  name: string;
  shortLabel: string;
  description: string;
  imageUrl: string;
  seats: number;
  baseSpeedKmh: number;
  baseTankLiters: number;
  baseConsumptionLPerKm: number;
  baseComfort: number; // 0 - 100
  purchasePrice: number;
  dailyMaintenanceBase: number;
}

export interface BusUpgrades {
  engine: number; // 1 - 5
  fuelTank: number; // 1 - 5
  suspension: number; // 1 - 5
}

export type HornStyle = 'standar' | 'basuri';

export type OnboardServiceKey =
  | 'wifi'
  | 'powerOutlet'
  | 'snackWater'
  | 'entertainment'
  | 'blanketPillow'
  | 'toilet';

export type WeatherType = 'cerah' | 'hujan' | 'kabut' | 'gelombang';

export type DrivingStyle = 'hemat' | 'normal' | 'cepat';

export type TrafficLevel = 'lancar' | 'padat' | 'macet';

export type ServicePart = 'all' | 'tires' | 'brakes' | 'oil';

export interface BusComponents {
  tires: number; // 0..100
  brakes: number; // 0..100
  oil: number; // 0..100
}

export interface Driver {
  id: string;
  name: string;
  rank: 'Pemula' | 'Reguler' | 'Senior';
  skill: number; // 1..100 (kecepatan & efisiensi BBM)
  safety: number; // 1..100 (menekan keausan & menaikkan reputasi)
  stamina: number; // 0..100 (kelelahan sopir)
  dailySalary: number;
  hireCost: number;
  assignedBusId: string | null;
  continuousDriveMinutes?: number; // jam setir beruntun sejak istirahat terakhir (batas sehat 240 mnt / 4 jam)
  dailyDriveMinutes?: number; // total jam setir hari ini (reset ganti hari)
}

export interface Cleaner {
  id: string;
  name: string;
  rank: 'Magang' | 'Reguler' | 'Pro';
  efficiency: number; // 1..100 (kualitas hasil cuci kabin & bodi)
  maxWashesPerDay: number; // kuota cuci harian (reset tiap ganti hari)
  washesDoneToday: number; // jumlah armada yang sudah dicuci hari ini
  dailySalary: number;
  hireCost: number;
  assignedBusId?: string | null;
}

export interface Bus {
  id: string;
  hullNumber: string; // e.g., NT-01
  name: string; // e.g., "Surya Selatan"
  chassisId: ChassisId;
  liveryColor: string;
  liveryStripe: string;
  rimColor: string;
  hasStrobo: boolean;
  hasWingSpoiler: boolean;
  hasUprightExhaust: boolean;
  hornStyle: HornStyle;
  cleanliness: number; // 0..100
  driverId: string | null;
  backupDriverId?: string | null;
  cleanerId?: string | null;
  routeId: string | null;
  status: BusStatus;
  progress: number; // 0..1 along route
  direction: 'outbound' | 'inbound';
  fuelLiters: number;
  condition: number; // 0..100 (rata-rata kondisi komponen)
  components: BusComponents;
  drivingStyle: DrivingStyle;
  upgrades: BusUpgrades;
  passengersOnBoard: number;
  totalTrips: number;
  onTimeTrips: number;
  lateTrips: number;
  totalRevenue: number;
  totalExpenses: number;
  totalKm: number;
  legElapsedMinutes: number;
  legPlannedMinutes: number;
  delaySecondsRemaining: number; // pause from incident or refuel
  repairTimeRemaining: number;
  activeIncidentId: string | null;
  lastLegNote: string;
  operatingScheduleEnabled?: boolean;
  operatingStartHour?: number; // 0..23
  operatingEndHour?: number; // 0..23
  currentLegFacts?: LegFacts;
  activeCharterId?: string | null;
  preCharterRouteId?: string | null;
  /** undefined = belum dipasang, true = terpasang & aktif, false = terpasang tapi nonaktif */
  services?: Partial<Record<OnboardServiceKey, boolean>>;
  /** Hari jatuh tempo perpanjangan STNK tahunan */
  stnkDueDay?: number;
  /** Hari jatuh tempo uji KIR 6 bulanan */
  kirDueDay?: number;
}

export type InsurancePlan = 'none' | 'tlo' | 'all_risk';

export interface MonthlyBillSummary {
  day: number;
  monthLabel: string;
  insuranceAmount: number;
  rentAmount: number;
  taxAmount: number;
  taxableProfit: number;
  totalAmount: number;
}

export interface TripIncidentFact {
  title: string;
  category: IncidentCategory;
  optionLabel: string;
  delayMinutes: number;
  reputationDelta: number;
}

export interface LegFacts {
  startedAtMinutesOfDay: number;
  worstTraffic: TrafficLevel;
  weathersSeen: WeatherType[];
  hadRestStop: boolean;
  restStopDelayMinutes: number;
  restStopReason?: 'kritis' | 'aturan_4jam';
  hadRefuelStop: boolean;
  usedFerry: boolean;
  minDriverStamina: number;
  incidents: TripIncidentFact[];
}

export type ReviewPersona = 'pekerja' | 'mahasiswa' | 'keluarga' | 'wisatawan' | 'pedagang';
export type ReviewSentiment = 'positif' | 'netral' | 'negatif';

export interface ReviewSubScores {
  punctuality: number; // 1..5
  comfort: number; // 1..5
  cleanliness: number; // 1..5
  driving: number; // 1..5
  value: number; // 1..5
}

export interface ReviewFactSnapshot {
  delayMinutes: number; // >0 terlambat, <=0 tepat/lebih cepat
  elapsedMinutes: number;
  plannedMinutes: number;
  cleanliness: number;
  condition: number;
  tires: number;
  brakes: number;
  oil: number;
  comfort: number;
  fare: number;
  competitorFare: number;
  fareDiffPct: number;
  drivingStyle: DrivingStyle;
  driverStamina: number;
  weather: WeatherType;
  traffic: TrafficLevel;
  hadRestStop: boolean;
  hadRefuelStop: boolean;
  hadIncident: boolean;
  incidentTitle?: string;
  hadBackupDriver: boolean;
  usedFerry: boolean;
  suspensionLevel: number;
  seasonBadge?: string;
  departurePeriod: 'dini_hari' | 'pagi' | 'siang' | 'sore' | 'malam';
}

export interface PassengerReview {
  id: string;
  day: number;
  timeText: string;
  dateText: string;
  passengerName: string;
  persona: ReviewPersona;
  busId: string;
  busHullNumber: string;
  busName: string;
  chassisName: string;
  tier: BusTier;
  routeId: string;
  routeLabel: string;
  fromCityName: string;
  toCityName: string;
  distanceKm: number;
  roadType: RoadType;
  driverName: string;
  driverRank: Driver['rank'] | 'Tanpa Sopir';
  rating: 1 | 2 | 3 | 4 | 5;
  subScores: ReviewSubScores;
  sentiment: ReviewSentiment;
  comment: string;
  highlights: string[];
  facts: ReviewFactSnapshot;
  replyText?: string;
  replyTone?: 'apresiasi' | 'permintaan_maaf' | 'tindak_lanjut';
  repliedDay?: number;
  isNew?: boolean;
}

export type IncidentCategory =
  | 'macet'
  | 'feri'
  | 'mekanik'
  | 'cuaca'
  | 'charter'
  | 'sopir'
  | 'razia'
  | 'restarea'
  | 'operan';

export interface IncidentOption {
  id: string;
  label: string;
  detail: string;
  cost: number; // positive = cost, negative = bonus revenue
  delayMinutes: number; // simulated delay added
  conditionDelta: number;
  reputationDelta: number;
  fuelDelta?: number;
  assignSpeedNote?: string;
}

export interface RoadIncident {
  id: string;
  busId: string;
  busHullNumber: string;
  routeId: string;
  routeLabel: string;
  category: IncidentCategory;
  title: string;
  description: string;
  remainingSeconds: number; // real-time seconds before auto-fallback
  defaultOptionId: string;
  options: IncidentOption[];
}

export interface DailyBusProfitSnapshot {
  busId: string;
  hullNumber: string;
  name: string;
  profit: number;
}

export interface DailyLedger {
  day: number;
  ticketRevenue: number;
  charterRevenue: number;
  fuelExpense: number;
  tollFerryExpense: number;
  maintenanceExpense: number;
  agentCommissionExpense: number;
  crewAllowanceExpense: number;
  loanInterestExpense: number;
  incidentExpense: number;
  legalExpense?: number;
  insuranceExpense?: number;
  rentExpense?: number;
  taxExpense?: number;
  upgradePurchaseExpense: number;
  tripsCompleted: number;
  passengersCarried: number;
  incidentCount?: number;
  fleetCount?: number;
  reputationEnd?: number;
  avgRating?: number;
  reviewCount?: number;
  closingCash?: number;
  bestBus?: DailyBusProfitSnapshot;
  worstBus?: DailyBusProfitSnapshot;
}

export interface OperationLog {
  id: string;
  day: number;
  timeText: string;
  category: 'perjalanan' | 'insiden' | 'bengkel' | 'keuangan' | 'rute';
  message: string;
  amountDelta?: number;
}

export interface ComputedBusStats {
  maxSpeedKmh: number;
  tankCapacityLiters: number;
  fuelPerKm: number;
  comfort: number;
  wearResistance: number; // 0.35..1 (lower multiplier = less wear)
  maintenancePerDay: number;
  maxRangeKm: number;
  seats: number;
}

export type CompetitorStrategy = 'murah' | 'seimbang' | 'premium';

export interface CompetitorPO {
  id: string;
  name: string;
  color: string;
  homeIsland: IslandName;
  strategy: CompetitorStrategy;
  fareBias: number; // e.g. -0.07 (7% lebih murah), +0.06 (6% lebih mahal)
  reputation: number; // 1..100
  fleetCount: number;
  passengersServed: number;
}

export interface UsedBusListing {
  id: string;
  chassisId: ChassisId;
  modelYear: number;
  odometerKm: number;
  originCity: string;
  previousOwner: string;
  liveryColor: string;
  liveryStripe: string;
  components: BusComponents;
  condition: number; // 0..100
  cleanliness: number; // 0..100
  fuelPercent: number; // 20..80
  price: number; // Rupiah, selalu lebih murah dari harga OTR baru
  newPriceRef: number; // Harga OTR baru sebagai pembanding
  estimatedRepairCost: number; // Estimasi biaya servis penuh di bengkel
  sellerNote: string;
  taxKirNote: string;
}

export interface AssistantPlanItem {
  id: string;
  text: string;
  targetDay?: number;
  done: boolean;
  createdAtDay: number;
}

export type CharterCategory =
  | 'study_tour'
  | 'ziarah'
  | 'wisata'
  | 'pernikahan'
  | 'korporat'
  | 'konferensi';

export interface CharterContract {
  id: string;
  title: string;
  clientName: string;
  category: CharterCategory;
  originCityId: string;
  destCityId: string;
  distanceKm: number;
  passengers: number;
  requiredTier: BusTier;
  durationMinutes: number;
  payout: number;
  penalty: number;
  expiresDay: number;
  status: 'open' | 'active' | 'completed' | 'expired';
  assignedBusId?: string | null;
  startedDay?: number;
  startedMinutesOfDay?: number;
  charterRouteId?: string;
}

export interface RouteProfitStat {
  routeId: string;
  label: string;
  isCharter?: boolean;
  trips: number;
  onTimeTrips: number;
  passengers: number;
  revenue: number;
  operatingCost: number;
}

export interface GameStateSnapshot {
  version: number;
  companyName: string;
  homeCityId: string;
  branchCityIds: string[];
  competitors: CompetitorPO[];
  cash: number;
  reputation: number; // 0..100
  day: number;
  minutesOfDay: number; // 0..1439
  totalPassengers: number;
  totalTrips: number;
  loanTaken: boolean;
  loanAmountOwed: number;
  soundEnabled: boolean;
  dieselPricePerLiter: number;
  previousDieselPrice: number;
  weather: WeatherType;
  weatherHoursRemaining: number;
  cities: City[];
  buses: Bus[];
  drivers: Driver[];
  availableDrivers: Driver[];
  routeStates: Record<string, RouteRuntimeState>;
  activeIncidents: RoadIncident[];
  ledgerHistory: DailyLedger[];
  currentLedger: DailyLedger;
  logs: OperationLog[];
  nextIncidentCooldown: number;
  nextBusSequence: number;
  tutorialDismissed?: boolean;
  customRoutes?: Route[];
  autoRepairEnabled?: boolean;
  autoRepairThreshold?: number; // persentase kondisi 20..90 (default 50)
  autoAssignDrivers?: boolean; // default true: sopir nganggur otomatis dipekerjakan
  autoAssignCleaners?: boolean; // default true: petugas kebersihan otomatis ditempatkan di bus
  autoCleanBuses?: boolean; // default true: tim kebersihan otomatis mencuci bus kotor di pool
  cleaners?: Cleaner[];
  availableCleaners?: Cleaner[];
  usedBuses?: UsedBusListing[];
  charterContracts?: CharterContract[];
  charterContractsDay?: number;
  routeStats?: Record<string, RouteProfitStat>;
  assistantEnabled?: boolean; // default true: bisa diaktif/nonaktifkan di Pengaturan
  assistantProactiveAlerts?: boolean; // default true: tampilkan badge pengingat penting
  assistantName?: string; // nama asisten kustom
  assistantPlans?: AssistantPlanItem[]; // daftar target & pengingat rencana pemain
  reviews?: PassengerReview[];
  dayStartBusTotals?: Record<string, { revenue: number; expenses: number }>;
  showDailySummaryModal?: boolean; // default true: tampilkan laporan tutup hari otomatis
  insurancePlan?: InsurancePlan; // default 'tlo'
  autoPayLegal?: boolean; // default false: auto-perpanjang STNK & KIR saat jatuh tempo
  lastMonthlyBillKey?: string; // mis. "2026-1"
  currentMonthProfit?: number; // akumulasi laba operasi bulan berjalan untuk dasar pajak bulanan
  lastMonthlyBillSummary?: MonthlyBillSummary;
}
