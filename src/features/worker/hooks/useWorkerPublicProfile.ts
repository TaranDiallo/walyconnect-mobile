import { useQuery } from "@tanstack/react-query";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
import type { WorkerProfile } from "@/shared/types/database";

export type WorkerPublicData = {
  workerId: string;
  name: string;
  avatarUrl: string | null;
  city: string | null;
  phone: string | null;
  headline: string | null;
  bio: string | null;
  rating: number;
  completedJobs: number;
  verificationStatus: WorkerProfile["verification_status"];
  isAvailable: boolean;
  services: string[];
  categoryId: string | null;
  baseCity: string | null;
  serviceRadiusKm: number;
  minPrice: number | null;
};

export function useWorkerPublicProfile(workerId: string) {
  return useQuery<WorkerPublicData | null>({
    queryKey: ["workerPublicProfile", workerId],
    queryFn: async () => {
      if (!hasSupabaseConfig || !supabase) return null;
      const [{ data: wp, error: wpErr }, { data: p, error: pErr }] = await Promise.all([
        supabase.from("worker_profiles").select("*").eq("user_id", workerId).maybeSingle(),
        supabase
          .from("profiles")
          .select("full_name, avatar_url, city, phone")
          .eq("user_id", workerId)
          .maybeSingle(),
      ]);
      if (wpErr || pErr || !wp || !p) return null;
      const workerProfile = wp as WorkerProfile;
      const profile = p as { full_name: string; avatar_url: string | null; city: string | null; phone: string | null };
      return {
        workerId,
        name: profile.full_name,
        avatarUrl: profile.avatar_url,
        city: profile.city,
        phone: profile.phone,
        headline: workerProfile.headline,
        bio: workerProfile.bio,
        rating: workerProfile.rating,
        completedJobs: workerProfile.completed_jobs,
        verificationStatus: workerProfile.verification_status,
        isAvailable: workerProfile.is_available,
        services: workerProfile.services,
        categoryId: workerProfile.category_ids[0] ?? null,
        baseCity: workerProfile.base_city,
        serviceRadiusKm: workerProfile.service_radius_km,
        minPrice: workerProfile.min_price,
      };
    },
    staleTime: 60_000,
    enabled: !!workerId,
  });
}
