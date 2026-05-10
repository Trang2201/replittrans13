import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React from "react";
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useColors } from "@/hooks/useColors";
import { useVocabulary } from "@/context/VocabularyContext";
import HanziDisplay from "@/components/HanziDisplay";
import StrokeAnimator from "@/components/StrokeAnimator";

const HSK_COLORS: Record<number, string> = {
  1: "#22C55E", 2: "#84CC16", 3: "#EAB308", 4: "#F97316",
  5: "#EF4444", 6: "#DC2626", 7: "#9333EA", 8: "#7C3AED", 9: "#1D4ED8",
};

export default function WordDetailScreen() {
  const colors = useColors();
  const router = useRouter();
  const { wordId } = useLocalSearchParams<{ wordId: string }>();
  const { words, deleteWord } = useVocabulary();

  const word = words.find((w) => w.id === wordId);

  if (!word) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Text style={[styles.notFound, { color: colors.text }]}>Không tìm thấy từ</Text>
      </View>
    );
  }

  const hskColor = HSK_COLORS[word.hskLevel] ?? "#9333EA";
  const accuracy =
    word.reviewCount > 0
      ? Math.round((word.correctCount / word.reviewCount) * 100)
      : null;

  const handleDelete = () => {
    Alert.alert("Xóa từ vựng", `Xóa "${word.hanzi}" khỏi thư viện?`, [
      { text: "Hủy", style: "cancel" },
      {
        text: "Xóa",
        style: "destructive",
        onPress: async () => {
          await deleteWord(word.id);
          router.back();
        },
      },
    ]);
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={[
        styles.content,
        { paddingBottom: Platform.OS === "web" ? 34 : 40 },
      ]}
      showsVerticalScrollIndicator={false}
    >
      {/* Main Display */}
      <Animated.View entering={FadeInDown.duration(300)} style={styles.mainCard}>
        <View style={[styles.heroCard, { backgroundColor: colors.card, borderColor: `${hskColor}33` }]}>
          <HanziDisplay
            hanzi={word.hanzi}
            pinyin={word.pinyin}
            hskLevel={word.hskLevel}
            size="lg"
            animated
          />

          <View style={styles.heroInfo}>
            <View style={[styles.posBadge, { backgroundColor: `${colors.accent}22` }]}>
              <Text style={[styles.posText, { color: colors.accent }]}>
                {word.partOfSpeech}
              </Text>
            </View>
            <Text style={[styles.vietnamese, { color: colors.text }]}>
              {word.vietnamese}
            </Text>
          </View>
        </View>
      </Animated.View>

      {/* Stats */}
      {word.reviewCount > 0 && (
        <Animated.View entering={FadeInDown.duration(300).delay(50)}>
          <View style={[styles.statsRow, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.statItem}>
              <Text style={[styles.statValue, { color: colors.primary }]}>{word.reviewCount}</Text>
              <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Lần ôn</Text>
            </View>
            <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
            <View style={styles.statItem}>
              <Text style={[styles.statValue, { color: colors.success }]}>{word.correctCount}</Text>
              <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Đúng</Text>
            </View>
            <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
            <View style={styles.statItem}>
              <Text style={[styles.statValue, { color: accuracy !== null && accuracy >= 70 ? colors.success : colors.destructive }]}>
                {accuracy}%
              </Text>
              <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Chính xác</Text>
            </View>
          </View>
        </Animated.View>
      )}

      {/* Stroke Animation */}
      <Animated.View entering={FadeInDown.duration(300).delay(100)}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Thứ tự nét viết</Text>
        <View style={[styles.animCard, { backgroundColor: colors.card, borderColor: `${hskColor}44` }]}>
          <StrokeAnimator hanzi={word.hanzi} />
        </View>
      </Animated.View>

      {/* Stroke Info */}
      <Animated.View entering={FadeInDown.duration(300).delay(150)}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Nét chữ & Bộ thủ</Text>
        <View style={[styles.infoCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.radicalRow}>
            <View style={[styles.radicalBox, { backgroundColor: `${hskColor}15`, borderColor: hskColor }]}>
              <Text style={[styles.radicalChar, { color: hskColor }]}>{word.radical}</Text>
              <Text style={[styles.radicalLabel, { color: colors.mutedForeground }]}>Bộ thủ</Text>
            </View>
            <Text style={[styles.strokeDesc, { color: colors.text }]}>
              {word.strokeDescription}
            </Text>
          </View>
        </View>
      </Animated.View>

      {/* Examples */}
      <Animated.View entering={FadeInDown.duration(300).delay(200)}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Câu ví dụ</Text>
        {word.examples.map((ex, i) => (
          <View
            key={i}
            style={[styles.exampleCard, { backgroundColor: colors.card, borderColor: colors.border, borderLeftColor: colors.primary }]}
          >
            <Text style={[styles.exChinese, { color: colors.text }]}>{ex.chinese}</Text>
            <Text style={[styles.exPinyin, { color: colors.mutedForeground }]}>{ex.pinyin}</Text>
            <Text style={[styles.exVietnamese, { color: colors.primary }]}>{ex.vietnamese}</Text>
          </View>
        ))}
      </Animated.View>

      {/* Similar Characters */}
      {word.similarChars.length > 0 && (
        <Animated.View entering={FadeInDown.duration(300).delay(200)}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Chữ dễ nhầm lẫn</Text>
          {word.similarChars.map((sc, i) => (
            <View
              key={i}
              style={[styles.similarCard, { backgroundColor: colors.card, borderColor: colors.border }]}
            >
              <View style={[styles.similarHanziBox, { backgroundColor: colors.muted }]}>
                <Text style={[styles.similarHanzi, { color: colors.text }]}>{sc.hanzi}</Text>
                <Text style={[styles.similarPinyin, { color: colors.mutedForeground }]}>{sc.pinyin}</Text>
              </View>
              <View style={styles.similarInfo}>
                <Text style={[styles.similarViet, { color: colors.text }]}>{sc.vietnamese}</Text>
                <View style={[styles.reasonBadge, { backgroundColor: `${colors.secondary}22` }]}>
                  <Ionicons name="warning-outline" size={12} color={colors.secondary} />
                  <Text style={[styles.reasonText, { color: colors.secondary }]}>{sc.reason}</Text>
                </View>
              </View>
            </View>
          ))}
        </Animated.View>
      )}

      {/* Actions */}
      <Animated.View entering={FadeInDown.duration(300).delay(250)} style={styles.actionsRow}>
        <Pressable
          style={[styles.quizBtn, { backgroundColor: colors.primary }]}
          onPress={() =>
            router.push({
              pathname: "/quiz-session",
              params: { wordIds: word.id, mode: "meaning" },
            })
          }
        >
          <Ionicons name="school" size={18} color="#FFF" />
          <Text style={styles.quizBtnText}>Luyện tập từ này</Text>
        </Pressable>
        <Pressable
          style={[styles.deleteBtn, { backgroundColor: `${colors.destructive}15`, borderColor: colors.destructive }]}
          onPress={handleDelete}
        >
          <Ionicons name="trash-outline" size={18} color={colors.destructive} />
        </Pressable>
      </Animated.View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingHorizontal: 20, paddingTop: 20 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  notFound: { fontSize: 18, fontWeight: "600" },
  mainCard: { marginBottom: 16 },
  heroCard: {
    borderRadius: 20,
    borderWidth: 2,
    padding: 24,
    flexDirection: "row",
    alignItems: "center",
    gap: 20,
  },
  heroInfo: { flex: 1, gap: 8 },
  posBadge: { alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  posText: { fontSize: 12, fontWeight: "700", textTransform: "uppercase" },
  vietnamese: { fontSize: 22, fontWeight: "700", lineHeight: 30 },
  statsRow: {
    flexDirection: "row",
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    marginBottom: 24,
    justifyContent: "space-around",
  },
  statItem: { alignItems: "center", gap: 4 },
  statValue: { fontSize: 24, fontWeight: "800" },
  statLabel: { fontSize: 12, fontWeight: "500" },
  statDivider: { width: 1 },
  sectionTitle: { fontSize: 18, fontWeight: "700", marginBottom: 12 },
  animCard: {
    borderRadius: 20,
    borderWidth: 2,
    marginBottom: 24,
    overflow: "hidden",
  },
  infoCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    marginBottom: 24,
  },
  radicalRow: { flexDirection: "row", alignItems: "flex-start", gap: 14 },
  radicalBox: {
    alignItems: "center",
    padding: 12,
    borderRadius: 14,
    borderWidth: 2,
    minWidth: 64,
  },
  radicalChar: { fontSize: 32, fontWeight: "700" },
  radicalLabel: { fontSize: 11, fontWeight: "600", marginTop: 4 },
  strokeDesc: { flex: 1, fontSize: 14, lineHeight: 22 },
  exampleCard: {
    borderRadius: 14,
    borderWidth: 1,
    borderLeftWidth: 4,
    padding: 14,
    marginBottom: 10,
    gap: 4,
  },
  exChinese: { fontSize: 18, fontWeight: "700" },
  exPinyin: { fontSize: 13 },
  exVietnamese: { fontSize: 14, fontWeight: "600", marginTop: 4 },
  similarCard: {
    flexDirection: "row",
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    marginBottom: 10,
    gap: 14,
    alignItems: "center",
  },
  similarHanziBox: {
    width: 60,
    alignItems: "center",
    padding: 8,
    borderRadius: 12,
  },
  similarHanzi: { fontSize: 28, fontWeight: "700" },
  similarPinyin: { fontSize: 11, marginTop: 2 },
  similarInfo: { flex: 1, gap: 6 },
  similarViet: { fontSize: 15, fontWeight: "600" },
  reasonBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  reasonText: { fontSize: 12, fontWeight: "500" },
  actionsRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 8,
  },
  quizBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
  },
  quizBtnText: { color: "#FFF", fontSize: 15, fontWeight: "700" },
  deleteBtn: {
    width: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    borderWidth: 1.5,
  },
  success: {},
  destructive: {},
});
