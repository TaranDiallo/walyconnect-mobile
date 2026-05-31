// Mock data for development / demo mode (no Supabase connection required)

export type MissionSummary = {
  id: string;
  title: string;
  category: string;
  categoryIcon: string;
  address: string;
  date: string;
  status: string;
  workerName?: string;
};

export type WorkerPreview = {
  id: string;
  name: string;
  trade: string;
  categoryId?: string;
  rating: number;
  completedJobs: number;
  distanceKm: number;
  etaMinutes: number;
  priceHint: string;
  available: boolean;
  yearsExperience?: number;
  verificationStatus?: "pending" | "verified" | "rejected";
  latitude?: number;
  longitude?: number;
};

export type RequestPreview = {
  id: string;
  assignmentId?: string;
  categorySlug: string;
  category: string;
  title: string;
  address: string;
  distanceKm: number;
  budget: string;
  urgency: "Maintenant" | "Aujourd'hui" | "Planifié";
  isDirect: boolean;
};

export type ChatMessage = {
  id: string;
  sender: "client" | "worker";
  authorName: string;
  text: string;
  time: string;
};

export type WalletTransaction = {
  id: string;
  label: string;
  date: string;
  amount: string;
  status: "Payé" | "En attente";
};

export const fixedServiceCategories = [
  { id: "plumbing", slug: "plumbing", name: "Plomberie", description: "Fuite, robinet, canalisation", icon: "water", active: true, created_at: new Date().toISOString() },
  { id: "electricity", slug: "electricity", name: "Électricité", description: "Panne, prise, éclairage", icon: "flash", active: true, created_at: new Date().toISOString() },
  { id: "carpentry", slug: "carpentry", name: "Menuiserie", description: "Porte, meuble, montage", icon: "hammer", active: true, created_at: new Date().toISOString() },
  { id: "painting", slug: "painting", name: "Peinture", description: "Mur, retouche, rénovation", icon: "color-palette", active: true, created_at: new Date().toISOString() },
  { id: "masonry", slug: "masonry", name: "Maçonnerie", description: "Réparation, pose, finition", icon: "cube", active: true, created_at: new Date().toISOString() },
  { id: "cleaning", slug: "cleaning", name: "Nettoyage", description: "Maison, bureau, chantier", icon: "sparkles", active: true, created_at: new Date().toISOString() },
];

export const fixedNearbyWorkers: WorkerPreview[] = [
  { id: "worker-alpha", name: "Mamadou Diallo", trade: "Plombier", categoryId: "plumbing", rating: 4.9, completedJobs: 132, distanceKm: 0.4, etaMinutes: 7, priceHint: "À partir de 80 000 GNF", available: true, yearsExperience: 8 },
  { id: "worker-beta", name: "Aïssatou Camara", trade: "Électricienne", categoryId: "electricity", rating: 4.8, completedJobs: 96, distanceKm: 1.2, etaMinutes: 14, priceHint: "À partir de 100 000 GNF", available: true, yearsExperience: 5 },
  { id: "worker-gamma", name: "Ibrahima Barry", trade: "Menuisier", categoryId: "carpentry", rating: 4.7, completedJobs: 73, distanceKm: 1.7, etaMinutes: 21, priceHint: "Devis sur place", available: true, yearsExperience: 12 },
  { id: "worker-delta", name: "Fatoumata Bah", trade: "Peintre", categoryId: "painting", rating: 4.6, completedJobs: 45, distanceKm: 0.8, etaMinutes: 10, priceHint: "À partir de 60 000 GNF", available: true, yearsExperience: 3 },
];

export const fixedIncomingRequests: RequestPreview[] = [
  { id: "req-001", categorySlug: "plumbing", category: "Plomberie", title: "Fuite sous évier", address: "Ratoma, Conakry", distanceKm: 1.4, budget: "80 000 - 120 000 GNF", urgency: "Maintenant", isDirect: true },
  { id: "req-002", categorySlug: "electricity", category: "Électricité", title: "Remplacer deux prises", address: "Kipé, Conakry", distanceKm: 2.8, budget: "100 000 GNF", urgency: "Aujourd'hui", isDirect: false },
];

export const fixedActiveMission = {
  id: "mission-001",
  title: "Fuite d'eau dans la cuisine",
  category: "Plomberie",
  status: "en_route" as const,
  workerName: "Mamadou Diallo",
  workerTrade: "Plombier",
  etaMinutes: 7,
  address: "Nongo, Conakry",
  priceHint: "80 000 - 120 000 GNF",
};

export const fixedChatMessages: ChatMessage[] = [
  { id: "msg-001", sender: "client", authorName: "Alpha Diallo", text: "Bonjour, la fuite est sous l'évier de la cuisine.", time: "09:18" },
  { id: "msg-002", sender: "worker", authorName: "Mamadou Diallo", text: "Bien reçu. J'arrive dans quelques minutes avec le matériel.", time: "09:19" },
  { id: "msg-003", sender: "client", authorName: "Alpha Diallo", text: "Parfait, je suis sur place.", time: "09:20" },
];

export const fixedWalletSummary = {
  balance: "420 000 GNF",
  pending: "120 000 GNF",
  nextPayout: "Vendredi",
  payoutMethod: "Orange Money · 6XX XX XX XX",
  transactions: [
    { id: "txn-001", label: "Fuite sous évier", date: "Aujourd'hui", amount: "+120 000 GNF", status: "En attente" as const },
    { id: "txn-002", label: "Installation prise", date: "Hier", amount: "+100 000 GNF", status: "Payé" as const },
    { id: "txn-003", label: "Réparation robinet", date: "24 avr.", amount: "+200 000 GNF", status: "Payé" as const },
  ] satisfies WalletTransaction[],
};

export const fixedClientProfile = {
  name: "Alpha Diallo",
  email: "alpha@walyconnect.com",
  phone: "+224 6XX XX XX XX",
  city: "Nongo, Conakry",
};

export const fixedWorkerAccountSettings = [
  { label: "Disponibilité", value: "Active" },
  { label: "Rayon d'intervention", value: "8 km" },
  { label: "Mode de paiement", value: "Orange Money" },
  { label: "Vérification", value: "En attente" },
];

export const fixedMissionHistory: MissionSummary[] = [
  {
    id: "hist-001",
    title: "Fuite d'eau dans la cuisine",
    category: "Plomberie",
    categoryIcon: "water-outline",
    address: "Nongo, Conakry",
    date: "Aujourd'hui",
    status: "en_route",
    workerName: "Mamadou Diallo",
  },
  {
    id: "hist-002",
    title: "Prise électrique défectueuse",
    category: "Électricité",
    categoryIcon: "flash-outline",
    address: "Kipé, Conakry",
    date: "Hier",
    status: "closed",
    workerName: "Aïssatou Camara",
  },
  {
    id: "hist-003",
    title: "Peinture du salon",
    category: "Peinture",
    categoryIcon: "color-palette-outline",
    address: "Ratoma, Conakry",
    date: "23 avr.",
    status: "client_confirmed",
    workerName: "Ibrahima Barry",
  },
];

export const fixedWorkerProfile = {
  user_id: "demo",
  headline: "Plombier professionnel",
  bio: "10 ans d'expérience en plomberie résidentielle et commerciale à Conakry.",
  category_ids: ["plumbing"],
  services: [],
  base_city: "Conakry",
  service_radius_km: 8,
  min_price: 50000,
  is_available: true,
  verification_status: "pending" as const,
  rating: 4.9,
  completed_jobs: 128,
  last_location: null,
  last_location_at: null,
  identity_document_url: null,
  payment_method: "Orange Money",
  payment_number: "224612345678",
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};
