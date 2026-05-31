export type AuthStackParamList = {
  Welcome: undefined;
  PhoneEntry: undefined;
  OtpVerify: { phone: string };
};

export type OnboardingStackParamList = {
  SignupRole: undefined;
  SignupClient: { role: "client" };
  SignupWorker: { role: "worker" };
};

export type AppTabParamList = {
  // Client tabs
  ClientHome: undefined;
  ClientMissions: undefined;
  // Worker tabs
  WorkerHome: undefined;
  WorkerWallet: undefined;
  WorkerProfileHome: undefined;
  // Shared
  AppProfile: undefined;
};

export type RootStackParamList = {
  Auth: undefined;
  Onboarding: undefined;
  AppTabs: undefined;
  RequestDetails: { categoryId?: string; workerId?: string; workerName?: string; workerCategoryId?: string; address?: string } | undefined;
  MissionTracking: { source?: "client" | "worker"; requestId?: string } | undefined;
  MissionChat: { source?: "client" | "worker"; requestId?: string } | undefined;
  WorkerProfile: undefined;
  EditProfile: undefined;
  EditWorkerProfile: undefined;
  Notifications: undefined;
  MissionHistory: undefined;
  MissionDetail: {
    missionId: string;
    title: string;
    category?: string;
    categoryIcon?: string;
    address: string;
    date?: string;
    status: string;
    workerName?: string;
  };
  WorkerRequestDetail: {
    requestId: string;
    assignmentId: string;
    title: string;
    category: string;
    address: string;
    urgency: "Maintenant" | "Aujourd'hui" | "Planifié";
    budget: string;
    distanceKm: number;
    isDirect: boolean;
  };
  WorkerPublicProfile: { workerId: string };
  NearbyMap: { location?: string } | undefined;
};
