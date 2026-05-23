import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import type { RootStackParamList } from "@/core/navigation/types";
import { useCreateServiceRequest } from "@/features/client/hooks/useServiceRequest";
import { useServiceCategories } from "@/features/client/hooks/useServiceCategories";
import { useProfile } from "@/features/profile/hooks/useProfile";
import { fixedServiceCategories } from "@/data/fixtures";
import { AppButton } from "@/shared/components/AppButton";
import { BackButton } from "@/shared/components/BackButton";
import { Card } from "@/shared/components/Card";
import { IconBadge } from "@/shared/components/IconBadge";
import { Screen } from "@/shared/components/Screen";
import { useColors } from "@/shared/theme/ThemeContext";
import { radii, spacing } from "@/shared/theme/spacing";
import { shadows } from "@/shared/theme/shadows";
import { typography } from "@/shared/theme/typography";
import type { UrgencyLevel } from "@/shared/types/database";

type RequestRoute = RouteProp<RootStackParamList, "RequestDetails">;
type Nav = NativeStackNavigationProp<RootStackParamList>;

// ── Date helpers ──────────────────────────────────────────────────────────────

const JOURS = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin",
              "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const DAY_HEADERS = ["L", "M", "M", "J", "V", "S", "D"];

function tomorrow(): Date {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(0, 0, 0, 0);
  return d;
}

function formatDateFR(date: Date): string {
  return `${JOURS[date.getDay()]} ${date.getDate()} ${MOIS[date.getMonth()]} ${date.getFullYear()}`;
}

function getMonthGrid(year: number, month: number): (Date | null)[][] {
  const offset = (new Date(year, month, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (Date | null)[] = Array(offset).fill(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d));
  while (cells.length % 7 !== 0) cells.push(null);
  const rows: (Date | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
  return rows;
}

// ── Constants ─────────────────────────────────────────────────────────────────

const URGENCY_OPTIONS: { label: string; value: UrgencyLevel }[] = [
  { label: "Maintenant", value: "now" },
  { label: "Aujourd'hui", value: "today" },
  { label: "Planifier", value: "scheduled" },
];

const SCHEDULE_HOURS = Array.from({ length: 15 }, (_, i) => i + 7); // 7 → 21

const NOW_SLOTS = [
  { label: "Dans l'heure", value: "1h" },
  { label: "Dans 2h", value: "2h" },
  { label: "Dans 3h", value: "3h" },
];

const TODAY_SLOTS = [
  { label: "Matin", sub: "8h – 12h", value: "morning" },
  { label: "Après-midi", sub: "12h – 17h", value: "afternoon" },
  { label: "Soir", sub: "17h – 20h", value: "evening" },
];

// ── Utilities ─────────────────────────────────────────────────────────────────

function computeScheduledFor(
  urgency: UrgencyLevel,
  nowSlot: string,
  todaySlot: string,
  scheduledDate: Date,
  scheduledHour: number,
): string | undefined {
  if (urgency === "now") {
    const hourMap: Record<string, number> = { "1h": 1, "2h": 2, "3h": 3 };
    const hours = hourMap[nowSlot] ?? 1;
    const d = new Date();
    d.setHours(d.getHours() + hours);
    d.setSeconds(0, 0);
    return d.toISOString();
  }
  if (urgency === "today") {
    const hourMap: Record<string, number> = { morning: 8, afternoon: 12, evening: 17 };
    const d = new Date();
    d.setHours(hourMap[todaySlot] ?? 8, 0, 0, 0);
    return d.toISOString();
  }
  if (urgency === "scheduled") {
    const d = new Date(scheduledDate);
    d.setHours(scheduledHour, 0, 0, 0);
    return d.toISOString();
  }
  return undefined;
}

// ── Screen ────────────────────────────────────────────────────────────────────

export function RequestDetailsScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<RequestRoute>();
  const colors = useColors();
  const params = route.params ?? {};

  const { data: categories } = useServiceCategories();
  const serviceCategories = categories ?? fixedServiceCategories;
  const createRequest = useCreateServiceRequest();
  const { data: profile } = useProfile();

  // Form state
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | undefined>(params.categoryId);
  const [description, setDescription] = useState("");
  const [address, setAddress] = useState(params.address ?? "");

  useEffect(() => {
    if (profile?.city) setAddress((prev) => prev || profile.city!);
  }, [profile?.city]);
  const [urgency, setUrgency] = useState<UrgencyLevel>("now");
  const [scheduledDate, setScheduledDate] = useState<Date>(tomorrow());
  const [budget, setBudget] = useState("");
  const [photoUris, setPhotoUris] = useState<string[]>([]);
  const [nowSlot, setNowSlot] = useState("1h");
  const [todaySlot, setTodaySlot] = useState("morning");
  const [scheduledHour, setScheduledHour] = useState(9);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [showExtras, setShowExtras] = useState(false);

  // Category sheet
  const [categorySheetVisible, setCategorySheetVisible] = useState(false);

  // Calendar
  const [calendarVisible, setCalendarVisible] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState<Date>(() => {
    const d = tomorrow();
    d.setDate(1);
    return d;
  });
  const minDate = useMemo(() => tomorrow(), []);
  const maxDate = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 90);
    d.setHours(23, 59, 59, 999);
    return d;
  }, []);

  const selectedCategory = useMemo(
    () =>
      serviceCategories.find(
        (c) => c.id === selectedCategoryId || c.slug === selectedCategoryId
      ) ?? serviceCategories[0],
    [serviceCategories, selectedCategoryId]
  );

  const workerCategoryMismatch =
    !!params.workerId &&
    !!params.workerCategoryId &&
    selectedCategory.id !== params.workerCategoryId;

  const workerOriginalCategory = useMemo(
    () => serviceCategories.find(
      (c) => c.id === params.workerCategoryId || c.slug === params.workerCategoryId
    ),
    [serviceCategories, params.workerCategoryId]
  );

  // ── Handlers ────────────────────────────────────────────────────────────────

  const adjustDate = (days: number) => {
    const next = new Date(scheduledDate);
    next.setDate(next.getDate() + days);
    if (next >= minDate && next <= maxDate) setScheduledDate(next);
  };


  const openCalendar = () => {
    const m = new Date(scheduledDate.getFullYear(), scheduledDate.getMonth(), 1);
    setCalendarMonth(m);
    setCalendarVisible(true);
  };

  const adjustCalendarMonth = (delta: number) => {
    setCalendarMonth((prev) => {
      const next = new Date(prev.getFullYear(), prev.getMonth() + delta, 1);
      const minM = new Date(minDate.getFullYear(), minDate.getMonth(), 1);
      const maxM = new Date(maxDate.getFullYear(), maxDate.getMonth(), 1);
      if (next < minM || next > maxM) return prev;
      return next;
    });
  };

  const handleLocate = async () => {
    setLocating(true);
    setError(null);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setError("Accès à la localisation refusé. Autorisez-le dans les réglages.");
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const results = await Location.reverseGeocodeAsync(pos.coords);
      const geo = results[0];
      if (geo) {
        const parts = [geo.district ?? geo.subregion, geo.city].filter(Boolean);
        setAddress(parts.join(", ") || (geo.formattedAddress ?? "Position actuelle"));
      }
    } catch {
      setError("Impossible de déterminer votre position.");
    } finally {
      setLocating(false);
    }
  };

  const handlePickPhoto = async () => {
    if (photoUris.length >= 3) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: "images",
      allowsEditing: true,
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) {
      setPhotoUris((prev) => [...prev, result.assets[0].uri]);
    }
  };

  const removePhoto = (index: number) => {
    setPhotoUris((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async () => {
    setError(null);
    if (!description.trim()) {
      setError("Décrivez le besoin pour continuer.");
      return;
    }
    if (!address.trim()) {
      setError("L'adresse d'intervention est obligatoire.");
      return;
    }
    try {
      const title = description.trim().split("\n")[0].slice(0, 100) || selectedCategory.name;
      const parsedBudget = budget.trim() ? Number(budget.replace(/\s/g, "")) : undefined;
      const result = await createRequest.mutateAsync({
        categoryId: selectedCategory.id,
        title,
        description: description.trim(),
        address: address.trim(),
        urgency,
        scheduledFor: computeScheduledFor(urgency, nowSlot, todaySlot, scheduledDate, scheduledHour),
        preferredWorkerId: params.workerId,
        clientBudget: Number.isNaN(parsedBudget) ? undefined : parsedBudget,
      });
      setSubmitted(true);
      await new Promise((resolve) => setTimeout(resolve, 700));
      navigation.navigate("MissionTracking", { source: "client", requestId: result.id });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur lors de la création de la demande.");
    }
  };

  // ── Render ───────────────────────────────────────────────────────────────────

  return (
    <Screen scroll={false} padded={false} contentStyle={styles.screenRoot}>
      {/* ── Header (fixe) ──────────────────────────── */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <BackButton onPress={() => navigation.goBack()} />
        <View style={styles.headerCenter}>
          <Text style={[styles.headerTitle, { color: colors.text }]} numberOfLines={1}>
            Nouvelle demande · {selectedCategory.name}
          </Text>
          {params.workerName ? (
            <Text style={[styles.headerSub, { color: colors.text }]} numberOfLines={1}>
              {params.workerName}
            </Text>
          ) : null}
        </View>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

      {/* Category card — tappable to change */}
      <Pressable
        onPress={() => setCategorySheetVisible(true)}
        style={({ pressed }) => [pressed && styles.pressed]}
      >
        <Card style={styles.categoryCard}>
          <IconBadge
            name={selectedCategory.icon as keyof typeof Ionicons.glyphMap}
            color={colors.primary}
            backgroundColor={colors.primarySubtle}
          />
          <View style={styles.categoryCopy}>
            <Text style={[styles.categoryLabel, { color: colors.textTertiary }]}>Service</Text>
            <Text style={[styles.categoryName, { color: colors.text }]}>{selectedCategory.name}</Text>
          </View>
          <View style={styles.changeChip}>
            <Text style={[styles.changeLabel, { color: colors.primary }]}>Changer</Text>
            <Ionicons name="chevron-forward" size={14} color={colors.primary} />
          </View>
        </Card>
      </Pressable>

      {/* Category/worker mismatch warning */}
      {workerCategoryMismatch && workerOriginalCategory ? (
        <View style={[styles.mismatchBanner, { backgroundColor: colors.warningSubtle, borderColor: colors.warning }]}>
          <Ionicons name="warning-outline" size={16} color={colors.warning} />
          <Text style={[styles.mismatchText, { color: colors.warningText }]}>
            {params.workerName} est spécialisé en {workerOriginalCategory.name.toLowerCase()}. Le service sélectionné peut ne pas correspondre à son profil.
          </Text>
        </View>
      ) : null}

      {/* Description */}
      <View style={styles.field}>
        <Text style={[styles.fieldLabel, { color: colors.text }]}>Décrivez le besoin</Text>
        <TextInput
          placeholder="Ex : fuite sous l'évier de la cuisine"
          placeholderTextColor={colors.textTertiary}
          style={[styles.textArea, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }]}
          multiline
          numberOfLines={4}
          textAlignVertical="top"
          value={description}
          onChangeText={setDescription}
          autoCapitalize="sentences"
        />
      </View>

      {/* Address */}
      <View style={styles.field}>
        <Text style={[styles.fieldLabel, { color: colors.text }]}>{"Adresse d'intervention"}</Text>
        <View style={[styles.inputRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Ionicons name="location-outline" color={colors.textTertiary} size={18} />
          <TextInput
            placeholder="Quartier, commune, Conakry"
            placeholderTextColor={colors.textTertiary}
            style={[styles.inputInner, { color: colors.text }]}
            value={address}
            onChangeText={setAddress}
            autoCapitalize="words"
            returnKeyType="done"
          />
          {address.length > 0 && (
            <Pressable onPress={() => setAddress("")} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={colors.textTertiary} />
            </Pressable>
          )}
          <Pressable
            onPress={handleLocate}
            disabled={locating}
            hitSlop={8}
            style={[styles.locateButton, { backgroundColor: colors.primarySubtle }]}
          >
            {locating
              ? <ActivityIndicator size="small" color={colors.primary} />
              : <Ionicons name="navigate" size={15} color={colors.primary} />
            }
          </Pressable>
        </View>
      </View>

      {/* Urgency */}
      <View style={styles.field}>
        <Text style={[styles.fieldLabel, { color: colors.text }]}>Quand ?</Text>
        <View style={[styles.segmented, { backgroundColor: colors.surfaceAlt }]}>
          {URGENCY_OPTIONS.map((opt) => {
            const active = urgency === opt.value;
            return (
              <Pressable
                key={opt.value}
                style={[styles.segment, active && { backgroundColor: colors.surface, ...shadows.sm }]}
                onPress={() => setUrgency(opt.value)}
              >
                <Text style={[styles.segmentText, { color: active ? colors.primary : colors.textTertiary }]}>
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Maintenant — créneaux */}
        {urgency === "now" && (
          <View style={styles.timeSlots}>
            {NOW_SLOTS.map((slot) => {
              const active = nowSlot === slot.value;
              return (
                <Pressable
                  key={slot.value}
                  style={[
                    styles.timeSlot,
                    { borderColor: active ? colors.primary : colors.border, backgroundColor: active ? colors.primarySubtle : colors.surface },
                  ]}
                  onPress={() => setNowSlot(slot.value)}
                >
                  <Text style={[styles.timeSlotLabel, { color: active ? colors.primary : colors.text }]}>
                    {slot.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}

        {/* Aujourd'hui — créneaux */}
        {urgency === "today" && (
          <View style={styles.timeSlots}>
            {TODAY_SLOTS.map((slot) => {
              const active = todaySlot === slot.value;
              return (
                <Pressable
                  key={slot.value}
                  style={[
                    styles.timeSlot,
                    { borderColor: active ? colors.primary : colors.border, backgroundColor: active ? colors.primarySubtle : colors.surface },
                  ]}
                  onPress={() => setTodaySlot(slot.value)}
                >
                  <Text style={[styles.timeSlotLabel, { color: active ? colors.primary : colors.text }]}>
                    {slot.label}
                  </Text>
                  <Text style={[styles.timeSlotSub, { color: active ? colors.primary : colors.textTertiary }]}>
                    {slot.sub}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}

        {/* Planifier — date ◄/► puis heure ◄/► */}
        {urgency === "scheduled" && (
          <View style={[styles.dateRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Pressable
                onPress={() => adjustDate(-1)}
                hitSlop={12}
                style={[styles.dateArrow, { borderColor: colors.border }]}
              >
                <Ionicons name="chevron-back" size={18} color={colors.textSecondary} />
              </Pressable>
              <Pressable
                onPress={openCalendar}
                style={({ pressed }) => [styles.dateCopy, pressed && styles.pressed]}
              >
                <Ionicons name="calendar-outline" size={15} color={colors.primary} />
                <Text style={[styles.dateText, { color: colors.text }]}>
                  {formatDateFR(scheduledDate)} · {String(scheduledHour).padStart(2, "0")}h00
                </Text>
              </Pressable>
              <Pressable
                onPress={() => adjustDate(1)}
                hitSlop={12}
                style={[styles.dateArrow, styles.dateArrowRight, { borderColor: colors.border }]}
              >
                <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
              </Pressable>
          </View>
        )}
      </View>

      {/* Accordion options supplémentaires */}
      <Pressable
        onPress={() => setShowExtras((v) => !v)}
        style={({ pressed }) => [styles.extrasToggle, pressed && styles.pressed]}
      >
        <Text style={[styles.extrasLabel, { color: colors.primary }]}>
          {showExtras ? "Moins d'options" : "Budget · Photos (optionnel)"}
        </Text>
        <Ionicons
          name={showExtras ? "chevron-up" : "chevron-down"}
          size={16}
          color={colors.primary}
        />
      </Pressable>

      {showExtras && (
        <>
          {/* Budget */}
          <View style={styles.field}>
            <Text style={[styles.fieldLabel, { color: colors.text }]}>
              Budget estimé{" "}
              <Text style={[styles.optional, { color: colors.textTertiary }]}>(optionnel)</Text>
            </Text>
            <View style={[styles.inputRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Ionicons name="cash-outline" color={colors.textTertiary} size={18} />
              <TextInput
                placeholder="Ex : 100 000"
                placeholderTextColor={colors.textTertiary}
                style={[styles.inputInner, { color: colors.text }]}
                value={budget}
                onChangeText={setBudget}
                keyboardType="numeric"
                returnKeyType="done"
              />
              <Text style={[styles.currencyLabel, { color: colors.textTertiary }]}>GNF</Text>
            </View>
          </View>

          {/* Photo */}
          <View style={styles.field}>
            <Text style={[styles.fieldLabel, { color: colors.text }]}>
              Photos{" "}
              <Text style={[styles.optional, { color: colors.textTertiary }]}>
                (optionnelles · {photoUris.length}/3)
              </Text>
            </Text>
            <View style={styles.photoGrid}>
              {photoUris.map((uri, index) => (
                <View key={uri} style={styles.photoThumb}>
                  <Image source={{ uri }} style={styles.thumbImage} resizeMode="cover" />
                  <Pressable
                    style={styles.thumbRemove}
                    onPress={() => removePhoto(index)}
                    hitSlop={4}
                  >
                    <Ionicons name="close" size={12} color="#fff" />
                  </Pressable>
                </View>
              ))}
              {photoUris.length < 3 && (
                <Pressable
                  style={({ pressed }) => [
                    styles.photoAdd,
                    { borderColor: colors.border, backgroundColor: colors.surface },
                    pressed && styles.pressed,
                  ]}
                  onPress={handlePickPhoto}
                >
                  <Ionicons name="camera-outline" size={22} color={colors.textTertiary} />
                  {photoUris.length === 0 && (
                    <Text style={[styles.photoAddText, { color: colors.textTertiary }]}>Ajouter</Text>
                  )}
                </Pressable>
              )}
            </View>
          </View>
        </>
      )}

      {error ? (
        <Text style={[styles.errorText, { color: colors.danger }]}>{error}</Text>
      ) : null}

      <AppButton
        label={submitted ? "Demande envoyée !" : params.workerId ? "Envoyer la demande" : "Trouver un travailleur"}
        onPress={handleSubmit}
        loading={createRequest.isPending}
        disabled={submitted}
        style={styles.submit}
      />

      </ScrollView>

      {/* Category picker bottom sheet */}
      <Modal
        visible={categorySheetVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setCategorySheetVisible(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setCategorySheetVisible(false)} />
        <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
          <View style={[styles.sheetHandle, { backgroundColor: colors.borderStrong }]} />
          <Text style={[styles.sheetTitle, { color: colors.text }]}>Choisir un service</Text>
          <ScrollView showsVerticalScrollIndicator={false}>
            {serviceCategories.map((cat, i) => {
              const active = cat.id === selectedCategory.id;
              return (
                <Pressable
                  key={cat.id}
                  style={({ pressed }) => [
                    styles.sheetRow,
                    i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
                    pressed && styles.pressed,
                  ]}
                  onPress={() => {
                    setSelectedCategoryId(cat.id);
                    setCategorySheetVisible(false);
                  }}
                >
                  <IconBadge
                    name={cat.icon as keyof typeof Ionicons.glyphMap}
                    color={active ? colors.primary : colors.textSecondary}
                    backgroundColor={active ? colors.primarySubtle : colors.surfaceAlt}
                    size={40}
                    iconSize={18}
                  />
                  <View style={styles.sheetCopy}>
                    <Text style={[styles.sheetRowName, { color: active ? colors.primary : colors.text }]}>
                      {cat.name}
                    </Text>
                    {cat.description ? (
                      <Text style={[styles.sheetRowDesc, { color: colors.textTertiary }]} numberOfLines={1}>
                        {cat.description}
                      </Text>
                    ) : null}
                  </View>
                  {active && <Ionicons name="checkmark" size={18} color={colors.primary} />}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </Modal>

      {/* Calendar picker */}
      <Modal
        visible={calendarVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setCalendarVisible(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setCalendarVisible(false)} />
        <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
          <View style={[styles.sheetHandle, { backgroundColor: colors.borderStrong }]} />

          {/* Month navigation */}
          <View style={styles.calendarHeader}>
            <Pressable onPress={() => adjustCalendarMonth(-1)} hitSlop={12} style={styles.calendarArrow}>
              <Ionicons name="chevron-back" size={20} color={colors.textSecondary} />
            </Pressable>
            <Text style={[styles.calendarTitle, { color: colors.text }]}>
              {MOIS[calendarMonth.getMonth()].charAt(0).toUpperCase() + MOIS[calendarMonth.getMonth()].slice(1)}{" "}
              {calendarMonth.getFullYear()}
            </Text>
            <Pressable onPress={() => adjustCalendarMonth(1)} hitSlop={12} style={styles.calendarArrow}>
              <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
            </Pressable>
          </View>

          {/* Day-of-week headers */}
          <View style={styles.calendarDayHeaders}>
            {DAY_HEADERS.map((d, i) => (
              <Text key={i} style={[styles.calendarDayHeader, { color: colors.textTertiary }]}>{d}</Text>
            ))}
          </View>

          {/* Day grid */}
          {getMonthGrid(calendarMonth.getFullYear(), calendarMonth.getMonth()).map((row, ri) => (
            <View key={ri} style={styles.calendarRow}>
              {row.map((date, di) => {
                if (!date) return <View key={di} style={styles.calendarCell} />;
                const isSelected = date.toDateString() === scheduledDate.toDateString();
                const isDisabled = date < minDate || date > maxDate;
                return (
                  <Pressable
                    key={di}
                    disabled={isDisabled}
                    style={[
                      styles.calendarCell,
                      isSelected && { backgroundColor: colors.primary },
                    ]}
                    onPress={() => setScheduledDate(date)}
                  >
                    <Text style={[
                      styles.calendarDayText,
                      { color: isDisabled ? colors.textTertiary : colors.text },
                      isSelected && { color: "#fff" },
                    ]}>
                      {date.getDate()}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ))}

          {/* Hour picker */}
          <View style={[styles.calendarDivider, { backgroundColor: colors.border }]} />
          <Text style={[styles.calendarSectionTitle, { color: colors.textSecondary }]}>Heure</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.calendarHourScroll}>
            {SCHEDULE_HOURS.map((h) => {
              const active = h === scheduledHour;
              return (
                <Pressable
                  key={h}
                  onPress={() => setScheduledHour(h)}
                  style={[
                    styles.calendarHourChip,
                    { borderColor: active ? colors.primary : colors.border, backgroundColor: active ? colors.primary : colors.surface },
                  ]}
                >
                  <Text style={[styles.calendarHourText, { color: active ? "#fff" : colors.text }]}>
                    {String(h).padStart(2, "0")}:00
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Confirm */}
          <Pressable
            style={[styles.calendarConfirm, { backgroundColor: colors.primary }]}
            onPress={() => setCalendarVisible(false)}
          >
            <Text style={styles.calendarConfirmText}>Confirmer</Text>
          </Pressable>
        </View>
      </Modal>
    </Screen>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screenRoot: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: spacing.sm,
    paddingRight: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerCenter: { flex: 1 },
  headerTitle: { ...typography.h3 },
  headerSub: { ...typography.bodyMedium, marginTop: 1 },
  scroll: { flex: 1 },
  scrollContent: { padding: spacing.xl, paddingTop: spacing.lg },

  // Category card
  categoryCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  categoryCopy: { flex: 1 },
  categoryLabel: { ...typography.caption },
  categoryName: { ...typography.h3, marginTop: 2 },
  changeChip: { flexDirection: "row", alignItems: "center", gap: 2 },
  changeLabel: { ...typography.captionStrong },

  // Mismatch warning
  mismatchBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginBottom: spacing.md,
  },
  mismatchText: { ...typography.caption, flex: 1 },

  // Fields
  field: { marginBottom: spacing.lg },
  fieldLabel: { ...typography.captionStrong, marginBottom: spacing.sm },
  optional: { ...typography.caption, fontWeight: "400" },

  textArea: {
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    minHeight: 110,
    ...typography.body,
    lineHeight: 22,
  },

  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    height: 52,
  },
  inputInner: { flex: 1, ...typography.body },
  currencyLabel: { ...typography.captionStrong },

  // Urgency segment
  segmented: {
    flexDirection: "row",
    borderRadius: radii.md,
    padding: 4,
  },
  segment: {
    flex: 1,
    minHeight: 40,
    borderRadius: radii.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  segmentText: { ...typography.captionStrong },

  // Date navigator
  dateRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: spacing.sm,
    borderWidth: 1,
    borderRadius: radii.md,
    overflow: "hidden",
    height: 52,
  },
  dateArrow: {
    width: 48,
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
    borderRightWidth: StyleSheet.hairlineWidth,
  },
  dateArrowRight: {
    borderRightWidth: 0,
    borderLeftWidth: StyleSheet.hairlineWidth,
  },
  dateCopy: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  dateText: { ...typography.bodyMedium },

  // Photo grid
  photoGrid: {
    flexDirection: "row",
    gap: spacing.sm,
    height: 90,
  },
  photoThumb: {
    flex: 1,
    borderRadius: radii.md,
    overflow: "hidden",
    position: "relative",
  },
  thumbImage: {
    width: "100%",
    height: "100%",
  },
  thumbRemove: {
    position: "absolute",
    top: 5,
    right: 5,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "rgba(0,0,0,0.55)",
    alignItems: "center",
    justifyContent: "center",
  },
  photoAdd: {
    flex: 1,
    borderRadius: radii.md,
    borderWidth: 1,
    borderStyle: "dashed",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
  },
  photoAddText: { ...typography.caption },

  errorText: {
    ...typography.caption,
    textAlign: "center",
    marginBottom: spacing.md,
  },
  submit: { marginTop: spacing.sm, marginBottom: spacing.xl },
  pressed: { opacity: 0.85 },

  // Category bottom sheet
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  sheet: {
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.huge,
    paddingTop: spacing.md,
    maxHeight: "75%",
  },
  sheetHandle: {
    alignSelf: "center",
    width: 36,
    height: 4,
    borderRadius: 2,
    marginBottom: spacing.xl,
  },
  sheetTitle: { ...typography.h2, marginBottom: spacing.lg },
  sheetRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.md,
    minHeight: 64,
  },
  sheetCopy: { flex: 1 },
  sheetRowName: { ...typography.bodyMedium },
  sheetRowDesc: { ...typography.caption, marginTop: 2 },

  // Calendar
  calendarHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.lg,
  },
  calendarArrow: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  calendarTitle: { ...typography.h3 },
  calendarDayHeaders: {
    flexDirection: "row",
    marginBottom: spacing.sm,
  },
  calendarDayHeader: {
    flex: 1,
    textAlign: "center",
    ...typography.captionStrong,
  },
  calendarRow: {
    flexDirection: "row",
    marginBottom: 4,
  },
  calendarCell: {
    flex: 1,
    height: 40,
    borderRadius: radii.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  calendarDayText: { ...typography.body },
  calendarDivider: { height: StyleSheet.hairlineWidth, marginVertical: spacing.lg },
  calendarSectionTitle: { ...typography.captionStrong, marginBottom: spacing.sm },
  calendarHourScroll: { flexGrow: 0, marginBottom: spacing.lg },
  calendarHourChip: {
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginRight: spacing.sm,
  },
  calendarHourText: { ...typography.captionStrong },
  calendarConfirm: {
    borderRadius: radii.md,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  calendarConfirmText: { ...typography.bodyMedium, color: "#fff" },

  // Time slots (now / today)
  timeSlots: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  timeSlot: {
    flex: 1,
    borderWidth: 1,
    borderRadius: radii.md,
    paddingVertical: spacing.sm,
    alignItems: "center",
  },
  timeSlotLabel: { ...typography.captionStrong },
  timeSlotSub: { ...typography.caption, marginTop: 2 },

  // Accordion extras toggle
  extrasToggle: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: spacing.md,
    marginBottom: spacing.sm,
  },
  extrasLabel: { ...typography.captionStrong },

  // Geolocation button
  locateButton: {
    width: 32,
    height: 32,
    borderRadius: radii.sm,
    alignItems: "center",
    justifyContent: "center",
  },
});
