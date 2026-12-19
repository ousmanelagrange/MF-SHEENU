import { Alert } from "react-native";
import { api, ApiError } from "./api";

export type ProposalKind =
  | "create_person"
  | "update_person"
  | "archive_person"
  | "add_parent_child"
  | "add_union"
  | "delete_parent_child"
  | "delete_union";

type Outcome<T> = { status: "done" | "proposed" | "cancelled"; result?: T };

export async function submitOrPropose<T>(
  direct: () => Promise<T>,
  kind: ProposalKind,
  payload: object,
): Promise<Outcome<T>> {
  try {
    return { status: "done", result: await direct() };
  } catch (e) {
    if (!(e instanceof ApiError) || e.code !== "out_of_scope") throw e;
  }
  return new Promise((resolve) => {
    Alert.alert(
      "Hors de votre périmètre",
      "Cette modification sera proposée au chef de branche ou au bureau. Voulez-vous l'envoyer ?",
      [
        { text: "Annuler", style: "cancel", onPress: () => resolve({ status: "cancelled" }) },
        {
          text: "Envoyer la proposition",
          onPress: async () => {
            try {
              await api("/proposals", { method: "POST", body: { kind, payload, message: null } });
              resolve({ status: "proposed" });
            } catch (err) {
              Alert.alert("Envoi impossible", (err as Error).message);
              resolve({ status: "cancelled" });
            }
          },
        },
      ],
    );
  });
}

export function tellProposal(outcome: { status: string }, done: string) {
  if (outcome.status === "proposed") Alert.alert("Proposition envoyée", "Vous la suivez dans « Propositions ».");
  else if (outcome.status === "done") Alert.alert("Enregistré", done);
}
