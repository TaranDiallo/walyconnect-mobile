import * as ImagePicker from "expo-image-picker";
import { ActionSheetIOS, Alert, Platform } from "react-native";
import { useMutation } from "@tanstack/react-query";
import { queryClient } from "@/core/query";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";
import { useAuth } from "@/core/auth/AuthProvider";

type PickedFile = { uri: string; ext: string; mimeType: string };

async function launchPicker(useCamera: boolean): Promise<PickedFile | null> {
  const fn = useCamera
    ? ImagePicker.launchCameraAsync
    : ImagePicker.launchImageLibraryAsync;
  const result = await fn({ mediaTypes: "images", allowsEditing: false, quality: 0.9 });
  if (result.canceled || !result.assets?.[0]) return null;
  const { uri } = result.assets[0];
  const ext = uri.split(".").pop()?.toLowerCase() ?? "jpg";
  return { uri, ext, mimeType: `image/${ext}` };
}

async function pickFile(): Promise<PickedFile | null> {
  return new Promise((resolve) => {
    const options = ["Bibliothèque de photos", "Prendre une photo", "Annuler"];
    if (Platform.OS === "ios") {
      ActionSheetIOS.showActionSheetWithOptions(
        { options, cancelButtonIndex: 2, title: "Pièce d'identité" },
        async (index) => {
          if (index === 2) { resolve(null); return; }
          resolve(await launchPicker(index === 1));
        },
      );
    } else {
      Alert.alert("Pièce d'identité", "Choisissez une source", [
        { text: "Bibliothèque de photos", onPress: async () => resolve(await launchPicker(false)) },
        { text: "Prendre une photo",      onPress: async () => resolve(await launchPicker(true)) },
        { text: "Annuler", style: "cancel", onPress: () => resolve(null) },
      ]);
    }
  });
}

export function useIdDocumentUpload() {
  const { user } = useAuth();

  return useMutation({
    mutationFn: async (): Promise<string | null> => {
      const picked = await pickFile();
      if (!picked) return null;
      const { uri, ext, mimeType } = picked;

      if (!user || !hasSupabaseConfig || !supabase) return uri;

      const response = await fetch(uri);
      const blob = await response.blob();
      const filePath = `${user.id}/identity.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("identity-documents")
        .upload(filePath, blob, { upsert: true, contentType: mimeType });
      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from("identity-documents")
        .getPublicUrl(filePath);

      const { error: updateError } = await supabase
        .from("worker_profiles")
        .update({ identity_document_url: publicUrl })
        .eq("user_id", user.id);
      if (updateError) throw updateError;

      queryClient.invalidateQueries({ queryKey: ["workerProfile"] });
      return publicUrl;
    },
  });
}
