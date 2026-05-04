import { Alert } from "react-native";
import { useAuth } from "./AuthProvider";

export function useRequireEmailConfirmed() {
  const { emailConfirmed, resendConfirmationEmail } = useAuth();

  return (action: () => void): void => {
    if (emailConfirmed) {
      action();
      return;
    }
    Alert.alert(
      "Email non confirmé",
      "Confirmez votre adresse email pour effectuer cette action.",
      [
        { text: "Annuler", style: "cancel" },
        {
          text: "Renvoyer l'email",
          onPress: () => {
            resendConfirmationEmail().catch(() => {});
          },
        },
      ]
    );
  };
}
