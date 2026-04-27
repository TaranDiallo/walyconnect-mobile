export type ServiceCategory = {
  id: string;
  name: string;
  description: string;
  icon: string;
  color: string;
};

export type WorkerPreview = {
  id: string;
  name: string;
  trade: string;
  rating: number;
  completedJobs: number;
  distanceKm: number;
  etaMinutes: number;
  priceHint: string;
  available: boolean;
};

export type RequestPreview = {
  id: string;
  category: string;
  title: string;
  address: string;
  distanceKm: number;
  budget: string;
  urgency: "Maintenant" | "Aujourd'hui" | "Planifié";
};

export type MissionMessage = {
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

export const serviceCategories: ServiceCategory[] = [
  {
    id: "plumbing",
    name: "Plomberie",
    description: "Fuite, robinet, canalisation",
    icon: "water",
    color: "#136db4"
  },
  {
    id: "electricity",
    name: "Électricité",
    description: "Panne, prise, éclairage",
    icon: "flash",
    color: "#136db4"
  },
  {
    id: "carpentry",
    name: "Menuiserie",
    description: "Porte, meuble, montage",
    icon: "hammer",
    color: "#136db4"
  },
  {
    id: "painting",
    name: "Peinture",
    description: "Mur, retouche, rénovation",
    icon: "color-palette",
    color: "#136db4"
  },
  {
    id: "masonry",
    name: "Maçonnerie",
    description: "Réparation, pose, finition",
    icon: "cube",
    color: "#136db4"
  },
  {
    id: "cleaning",
    name: "Nettoyage",
    description: "Maison, bureau, chantier",
    icon: "sparkles",
    color: "#136db4"
  }
];

export const nearbyWorkers: WorkerPreview[] = [
  {
    id: "worker-alpha",
    name: "Mamadou Diallo",
    trade: "Plombier",
    rating: 4.9,
    completedJobs: 128,
    distanceKm: 1.2,
    etaMinutes: 14,
    priceHint: "À partir de 80 000 GNF",
    available: true
  },
  {
    id: "worker-beta",
    name: "Aïssatou Camara",
    trade: "Électricienne",
    rating: 4.8,
    completedJobs: 96,
    distanceKm: 2.4,
    etaMinutes: 22,
    priceHint: "À partir de 100 000 GNF",
    available: true
  },
  {
    id: "worker-gamma",
    name: "Ibrahima Barry",
    trade: "Menuisier",
    rating: 4.7,
    completedJobs: 73,
    distanceKm: 3.1,
    etaMinutes: 31,
    priceHint: "Devis sur place",
    available: false
  }
];

export const incomingRequests: RequestPreview[] = [
  {
    id: "req-001",
    category: "Plomberie",
    title: "Fuite sous évier",
    address: "Ratoma, Conakry",
    distanceKm: 1.4,
    budget: "80 000 - 120 000 GNF",
    urgency: "Maintenant"
  },
  {
    id: "req-002",
    category: "Électricité",
    title: "Remplacer deux prises",
    address: "Kipé, Conakry",
    distanceKm: 2.8,
    budget: "100 000 GNF",
    urgency: "Aujourd'hui"
  }
];

export const activeMission = {
  id: "mission-001",
  title: "Fuite d'eau dans la cuisine",
  category: "Plomberie",
  status: "Travailleur en route",
  workerName: "Mamadou Diallo",
  workerTrade: "Plombier",
  etaMinutes: 12,
  address: "Nongo, Conakry",
  priceHint: "80 000 - 120 000 GNF"
};

export const missionMessages: MissionMessage[] = [
  {
    id: "msg-001",
    sender: "client",
    authorName: "Alpha Diallo",
    text: "Bonjour, la fuite est sous l'évier de la cuisine.",
    time: "09:18"
  },
  {
    id: "msg-002",
    sender: "worker",
    authorName: "Mamadou Diallo",
    text: "Bien reçu. J'arrive dans quelques minutes avec le matériel.",
    time: "09:19"
  },
  {
    id: "msg-003",
    sender: "client",
    authorName: "Alpha Diallo",
    text: "Parfait, je suis sur place.",
    time: "09:20"
  }
];

export const walletSummary = {
  balance: "420 000 GNF",
  pending: "120 000 GNF",
  nextPayout: "Vendredi",
  payoutMethod: "Orange Money · 6XX XX XX XX",
  transactions: [
    {
      id: "txn-001",
      label: "Fuite sous évier",
      date: "Aujourd'hui",
      amount: "+120 000 GNF",
      status: "En attente"
    },
    {
      id: "txn-002",
      label: "Installation prise",
      date: "Hier",
      amount: "+100 000 GNF",
      status: "Payé"
    },
    {
      id: "txn-003",
      label: "Réparation robinet",
      date: "24 avr.",
      amount: "+200 000 GNF",
      status: "Payé"
    }
  ] satisfies WalletTransaction[]
};

export const clientProfileSettings = [
  { label: "Adresses enregistrées", value: "Maison · Nongo" },
  { label: "Téléphone", value: "+224 6XX XX XX XX" },
  { label: "Notifications", value: "Activées" },
  { label: "Moyen de paiement", value: "À configurer" }
];

export const workerAccountSettings = [
  { label: "Disponibilité", value: "Active" },
  { label: "Rayon d'intervention", value: "8 km" },
  { label: "Mode de paiement", value: "Orange Money" },
  { label: "Vérification", value: "En attente" }
];
