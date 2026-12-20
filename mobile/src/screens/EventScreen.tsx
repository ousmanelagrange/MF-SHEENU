// Une collecte sur mobile : avancement, ma part, déclarer un paiement,
// paiements à valider (trésorier) et état de chacun.

import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { api } from "../api";
import { isQueued, send, tellQueued } from "../sync";
import { Button, Field, PersonRow, s } from "../components/ui";
import { STATUS_COLORS, STATUS_LABELS, money } from "../money";
import { colors, fonts } from "../theme";
import type { ContributionEvent, ContributionKind, DueRow, DueStatus, FundExpense, HonorRow, Payment } from "../types";
import { ProgressBar } from "./ContributionsScreen";

const METHODS: [Payment["method"], string][] = [
  ["mobile_money", "Mobile Money"],
  ["cash", "Espèces"],
  ["bank", "Virement"],
];

const KIND_LABELS: Record<ContributionKind, string> = {
  mourning: "Deuil",
  wedding: "Mariage",
  birth: "Naissance",
  sickness: "Maladie",
  congress: "Congrès",
  meeting: "Réunion / Gouon",
  project: "Projet",
  annual: "Cotisation annuelle",
  fund: "Caisse / Fonds",
  regular: "Cotisation régulière",
  other: "Autre",
};

export function EventScreen({ id, meId, onOpenPerson }: { id: string; meId: string | null; onOpenPerson: (id: string) => void }) {
  const [event, setEvent] = useState<ContributionEvent | null>(null);
  const [rows, setRows] = useState<DueRow[]>([]);
  const [pending, setPending] = useState<Payment[]>([]);
  const [expenses, setExpenses] = useState<FundExpense[]>([]);
  const [honor, setHonor] = useState<HonorRow[]>([]);
  const [filter, setFilter] = useState<DueStatus | "any">("unpaid");
  const [declaring, setDeclaring] = useState(false);
  const [expenseAmount, setExpenseAmount] = useState("");
  const [expenseReason, setExpenseReason] = useState("");
  const [transferAmount, setTransferAmount] = useState("");
  const [transferNote, setTransferNote] = useState("");

  const load = useCallback(async () => {
    const e = await api<ContributionEvent>(`/contributions/events/${id}`);
    setEvent(e);
    setRows(await api<DueRow[]>(`/contributions/events/${id}/dues`));
    setPending(e.can_manage ? await api<Payment[]>(`/contributions/events/${id}/payments`, { query: { status: "declared" } }) : []);
    setHonor(await api<HonorRow[]>(`/contributions/events/${id}/honor`).catch(() => []));
    setExpenses(e.kind === "fund" ? await api<FundExpense[]>(`/contributions/events/${id}/expenses`).catch(() => []) : []);
  }, [id]);
  useEffect(() => {
    void load();
  }, [load]);

  if (!event) return <ActivityIndicator style={{ marginTop: 40 }} />;
  const mine = rows.find((r) => r.person.id === meId);
  const open = event.status === "open";

  const review = async (p: Payment, action: "validate" | "reject") => {
    try {
      const r = await send(`/contributions/payments/${p.id}/${action}`, {
        method: "POST",
        body: action === "reject" ? { note: "Paiement non reçu" } : {},
        label: `${action === "validate" ? "Validation" : "Refus"} du paiement de ${p.person?.display_name ?? "?"}`,
      });
      if (isQueued(r)) {
        setPending((list) => list.filter((x) => x.id !== p.id));
        return tellQueued();
      }
      void load();
    } catch (e) {
      Alert.alert("Action impossible", (e as Error).message);
    }
  };

  return (
    <ScrollView style={{ backgroundColor: colors.cotton }} contentContainerStyle={{ paddingBottom: 140 }} keyboardShouldPersistTaps="handled">
      <View style={{ padding: 20, gap: 14, backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: colors.line }}>
        <Text style={s.h1}>{event.title}</Text>
        <Text style={s.sub}>{KIND_LABELS[event.kind] ?? "Collecte"}{event.deadline ? ` · échéance ${new Date(event.deadline).toLocaleDateString("fr-FR")}` : ""}</Text>
        {event.description && <Text style={s.lead}>{event.description}</Text>}
        <ProgressBar event={event} />
        <Text style={s.sub}>
          {event.totals.paid} à jour, {event.totals.partial} partiels, {event.totals.unpaid} non payés
        </Text>
        {event.kind === "fund" && (
          <Text style={s.sub}>Solde caisse: {money(event.totals.balance ?? (event.totals.collected - (event.totals.spent ?? 0)), event.currency)} · Dépenses: {money(event.totals.spent ?? 0, event.currency)}</Text>
        )}
        {event.kind === "regular" && event.period_start && event.period_end && (
          <Text style={s.sub}>Période: {new Date(event.period_start).toLocaleDateString("fr-FR")} → {new Date(event.period_end).toLocaleDateString("fr-FR")} ({event.period_kind})</Text>
        )}
        {event.min_amount ? <Text style={s.sub}>Minimum suggéré: {money(event.min_amount, event.currency)} (surplus accepté)</Text> : null}
        {mine && (
          <View style={{ padding: 14, borderRadius: 8, backgroundColor: colors.indigo50, gap: 4 }}>
            <Text style={{ fontFamily: fonts.uiSemi, color: colors.indigo900 }}>Ma part</Text>
            <Text style={{ fontFamily: fonts.ui, color: colors.indigo900 }}>
              {money(mine.paid, event.currency)} payés sur {money(mine.amount, event.currency)}, {STATUS_LABELS[mine.status].toLowerCase()}
            </Text>
          </View>
        )}
        {open && !declaring && <Button title="Déclarer un paiement" onPress={() => setDeclaring(true)} />}
        {declaring && (
          <PaymentForm
            event={event}
            personId={meId}
            defaultAmount={mine ? Math.max(mine.amount - mine.paid, 0) : 0}
            onCancel={() => setDeclaring(false)}
            onDone={() => {
              setDeclaring(false);
              void load();
            }}
          />
        )}
      </View>

      {pending.length > 0 && (
        <>
          <Text style={s.section}>À valider ({pending.length})</Text>
          {pending.map((p) => (
            <View key={p.id} style={[s.row, { flexDirection: "column", alignItems: "stretch", gap: 8 }]}>
              <Text style={s.name}>
                {p.person?.display_name} : {money(p.amount, event.currency)}
              </Text>
              <Text style={s.sub}>
                {p.reference ? `Réf. ${p.reference}, ` : ""}déclaré par {p.declared_by_name}
              </Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <Button title="Valider" onPress={() => review(p, "validate")} />
                </View>
                <View style={{ flex: 1 }}>
                  <Button title="Refuser" kind="ghost" onPress={() => review(p, "reject")} />
                </View>
              </View>
            </View>
          ))}
        </>
      )}

      {honor.length > 0 && (
        <View style={{ margin: 16, marginBottom: 0, padding: 14, borderRadius: 8, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, gap: 8 }}>
          <Text style={{ fontFamily: fonts.uiSemi, color: colors.indigo900 }}>{event.honor_icon ? `${event.honor_icon} ` : ""}{event.honor_title || "Tableau d'honneur"}</Text>
          {honor.map((h) => <Text key={h.person.id} style={s.sub}>{h.rank}. {h.person.display_name} — {money(h.amount, event.currency)}</Text>)}
        </View>
      )}

      {event.kind === "fund" && (
        <View style={{ margin: 16, marginBottom: 0, padding: 14, borderRadius: 8, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, gap: 8 }}>
          <Text style={{ fontFamily: fonts.uiSemi, color: colors.indigo900 }}>Sorties du fonds</Text>
          {expenses.length === 0 ? <Text style={s.sub}>Aucune sortie enregistrée.</Text> : expenses.map((ex) => <Text key={ex.id} style={s.sub}>- {new Date(ex.spent_at).toLocaleDateString("fr-FR")} · {money(ex.amount, event.currency)} · {ex.reason}</Text>)}
          {event.can_manage && open && (
            <View style={{ gap: 8, marginTop: 4 }}>
              <TextInput value={expenseAmount} onChangeText={(v)=>setExpenseAmount(v.replace(/\D/g,''))} placeholder="Montant sortie" keyboardType="number-pad" placeholderTextColor={colors.muted} style={s.input} />
              <TextInput value={expenseReason} onChangeText={setExpenseReason} placeholder="Motif (maladie, urgence...)" placeholderTextColor={colors.muted} style={s.input} />
              <Button title="Enregistrer la sortie" kind="ghost" onPress={async ()=>{ try { await send(`/contributions/events/${event.id}/expenses`, { method:'POST', body:{ amount:Number(expenseAmount), reason: expenseReason.trim() }, label:`Sortie caisse ${event.title}` }); setExpenseAmount(''); setExpenseReason(''); await load(); } catch(e){ Alert.alert('Erreur', (e as Error).message); } }} disabled={!Number(expenseAmount) || !expenseReason.trim()} />
              <Text style={s.sub}>Chaque sortie augmente automatiquement le dû restant à recouvrer.</Text>
            </View>
          )}
        </View>
      )}

      {(event.kind !== "fund" && event.kind !== "regular") && (
        <View style={{ margin: 16, marginBottom: 0, padding: 14, borderRadius: 8, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, gap: 8 }}>
          <Text style={{ fontFamily: fonts.uiSemi, color: colors.indigo900 }}>Transfert au bénéficiaire</Text>
          <Text style={s.sub}>Statut: {event.transfer_status === 'transferred' ? 'Transféré' : event.transfer_status === 'pending' ? 'En cours' : 'Non transféré'}{event.transferred_at ? ` · ${new Date(event.transferred_at).toLocaleDateString('fr-FR')}` : ''}</Text>
          {event.transfer_amount != null && <Text style={s.sub}>Montant: {money(event.transfer_amount, event.currency)}</Text>}
          {event.transfer_note ? <Text style={s.sub}>Note: {event.transfer_note}</Text> : null}
          {event.transfer_proof_url ? <Text style={s.sub}>Preuve enregistrée.</Text> : null}
          {event.can_manage && (
            <View style={{ gap: 8 }}>
              <TextInput value={transferAmount} onChangeText={(v)=>setTransferAmount(v.replace(/\D/g,''))} placeholder="Montant transféré" keyboardType="number-pad" placeholderTextColor={colors.muted} style={s.input} />
              <TextInput value={transferNote} onChangeText={setTransferNote} placeholder="Note / référence" placeholderTextColor={colors.muted} style={s.input} />
              <Button title="Marquer comme transféré" kind="ghost" onPress={async ()=>{ try { await api(`/contributions/events/${event.id}/transfer`, { method:'POST', body:{ transfer_status:'transferred', transfer_amount: transferAmount?Number(transferAmount):undefined, transfer_note: transferNote || undefined, transferred_at: new Date().toISOString() } }); setTransferAmount(''); setTransferNote(''); await load(); } catch(e){ Alert.alert('Erreur',(e as Error).message);} }} />
            </View>
          )}
        </View>
      )}

      {event.status === "closed" && (
        <View style={{ margin: 16, marginBottom: 0, padding: 14, borderRadius: 8, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, gap: 4 }}>
          <Text style={{ fontFamily: fonts.uiSemi, color: colors.indigo900 }}>Historique conservé</Text>
          <Text style={s.sub}>Cette collecte est clôturée. Les montants et paiements restent visibles pour tous les membres.</Text>
        </View>
      )}

      <View style={{ flexDirection: "row", gap: 6, paddingHorizontal: 16, paddingTop: 20, flexWrap: "wrap" }}>
        {(["unpaid", "partial", "paid", "any"] as const).map((f) => (
          <Pressable
            key={f}
            onPress={() => setFilter(f)}
            style={{
              paddingHorizontal: 12,
              paddingVertical: 6,
              borderRadius: 16,
              backgroundColor: filter === f ? colors.indigo700 : colors.white,
              borderWidth: 1,
              borderColor: filter === f ? colors.indigo700 : colors.line,
            }}
          >
            <Text style={{ fontFamily: fonts.uiMedium, fontSize: 13, color: filter === f ? colors.white : colors.indigo900 }}>
              {f === "any" ? "Tous" : STATUS_LABELS[f]}
            </Text>
          </Pressable>
        ))}
      </View>
      <View style={{ marginTop: 8 }}>
        {rows
          .filter((r) => filter === "any" || r.status === filter)
          .slice(0, 200)
          .map((r) => (
            <PersonRow
              key={r.person.id}
              person={r.person}
              meta={`${money(r.paid, event.currency)} / ${money(r.amount, event.currency)}`}
              metaColor={STATUS_COLORS[r.status]}
              onPress={() => onOpenPerson(r.person.id)}
            />
          ))}
      </View>
    </ScrollView>
  );
}

function PaymentForm({
  event,
  personId,
  defaultAmount,
  onCancel,
  onDone,
}: {
  event: ContributionEvent;
  personId: string | null;
  defaultAmount: number;
  onCancel: () => void;
  onDone: () => void;
}) {
  const [amount, setAmount] = useState(defaultAmount ? String(defaultAmount) : "");
  const [method, setMethod] = useState<Payment["method"]>("mobile_money");
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!personId) return;
    setBusy(true);
    try {
      const p = await send<Payment>(`/contributions/events/${event.id}/payments`, {
        method: "POST",
        body: { person_id: personId, amount: Number(amount), method, reference: reference || null },
        label: `Paiement de ${amount} FCFA, ${event.title}`,
      });
      if (isQueued(p)) {
        tellQueued();
        return onDone();
      }
      Alert.alert(
        p.status === "validated" ? "Paiement enregistré" : "Paiement déclaré",
        p.status === "validated" ? "" : "Le trésorier va le valider.",
      );
      onDone();
    } catch (e) {
      Alert.alert("Déclaration impossible", (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ gap: 4 }}>
      <Field label="Montant" value={amount} onChangeText={(v) => setAmount(v.replace(/\D/g, ""))} keyboardType="number-pad" />
      <Text style={s.label}>Moyen</Text>
      <View style={{ flexDirection: "row", gap: 6, marginBottom: 16 }}>
        {METHODS.map(([value, label]) => (
          <Pressable
            key={value}
            onPress={() => setMethod(value)}
            style={{
              flex: 1,
              alignItems: "center",
              paddingVertical: 9,
              borderRadius: 6,
              borderWidth: 1,
              borderColor: method === value ? colors.indigo700 : colors.line,
              backgroundColor: method === value ? colors.indigo50 : colors.white,
            }}
          >
            <Text style={{ fontFamily: fonts.uiMedium, fontSize: 13, color: colors.indigo900 }}>{label}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={s.label}>Référence de la transaction</Text>
      <TextInput
        value={reference}
        onChangeText={setReference}
        style={[s.input, { marginBottom: 16 }]}
        placeholder="MP261027…"
        placeholderTextColor={colors.muted}
        autoCapitalize="characters"
      />
      <Button title={busy ? "Envoi…" : "Déclarer"} onPress={submit} disabled={busy || !Number(amount)} />
      <Button title="Annuler" kind="ghost" onPress={onCancel} />
    </View>
  );
}
