import * as ImagePicker from "expo-image-picker";
import { useMutation } from "@tanstack/react-query";
import { queryClient } from "@/core/query";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
import { useAuth } from "@/core/auth/AuthProvider";

export function useAvatarUpload() {
  const { user } = useAuth();

  return useMutation({
    mutationFn: async (): Promise<string | null> => {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: "images",
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (result.canceled || !result.assets[0]) return null;
      const { uri, mimeType } = result.assets[0];

      // Demo mode: display local URI without persisting
      if (!user || !hasSupabaseConfig || !supabase) return uri;

      // Résoudre le MIME type correct (l'extension "jpg" ≠ MIME "image/jpeg")
      const contentType = mimeType ?? "image/jpeg";
      const extMap: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
      const ext = extMap[contentType] ?? "jpg";
      const filePath = `${user.id}.${ext}`;

      // Upload to Supabase Storage
      const response = await fetch(uri);
      const blob = await response.blob();

      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(filePath, blob, { upsert: true, contentType });
      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from("avatars")
        .getPublicUrl(filePath);

      // Append version to bust React Native's image cache on re-upload
      const versionedUrl = `${publicUrl}?v=${Date.now()}`;

      const { error: updateError } = await supabase
        .from("profiles")
        .update({ avatar_url: versionedUrl })
        .eq("user_id", user.id);
      if (updateError) throw updateError;

      queryClient.invalidateQueries({ queryKey: ["profile"] });
      return versionedUrl;
    },
  });
}
