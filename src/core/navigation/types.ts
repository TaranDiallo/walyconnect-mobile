export type AuthStackParamList = {
  Welcome: undefined;
  Login: undefined;
  SignupRole: undefined;
  SignupClient: { role: "client" };
  SignupWorker: { role: "worker" };
  ForgotPassword: undefined;
};

export type RootStackParamList = {
  Auth: undefined;
  ClientTabs: undefined;
  WorkerTabs: undefined;
  RequestDetails: { categoryId?: string; workerId?: string } | undefined;
  MissionTracking: { source?: "client" | "worker" } | undefined;
  MissionChat: { source?: "client" | "worker"; requestId?: string } | undefined;
  WorkerProfile: undefined;
  ResetPassword: undefined;
};

export type ClientTabParamList = {
  ClientHome: undefined;
  ClientMissions: undefined;
  ClientProfile: undefined;
};

export type WorkerTabParamList = {
  WorkerHome: undefined;
  WorkerWallet: undefined;
  WorkerProfileHome: undefined;
  WorkerAccount: undefined;
};
