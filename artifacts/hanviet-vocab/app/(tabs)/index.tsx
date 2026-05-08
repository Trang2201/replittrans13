import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated, {
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAnalyzeImage } from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";
import { useVocabulary } from "@/context/VocabularyContext";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export default function ScanScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { addWordsFromScan } = useVocabulary();

  const [selectedImage, setSelectedImage] = useState<{
    uri: string;
    base64: string;
    mimeType: string;
  } | null>(null);
  const [sourceName, setSourceName] = useState("");
  const [sourceType, setSourceType] = useState<"day" | "novel" | "custom">("day");

  const analyzeImage = useAnalyzeImage();

  const cameraScale = useSharedValue(1);
  const galleryScale = useSharedValue(1);

  const cameraStyle = useAnimatedStyle(() => ({
    transform: [{ scale: cameraScale.value }],
  }));
  const galleryStyle = useAnimatedStyle(() => ({
    transform: [{ scale: galleryScale.value }],
  }));

  const extractBase64 = (asset: ImagePicker.ImagePickerAsset): string => {
    // expo-image-picker on web may return base64 data embedded in the URI
    if (asset.base64) return asset.base64;
    if (asset.uri?.startsWith("data:")) {
      const parts = asset.uri.split(",");
      return parts[1] ?? "";
    }
    return "";
  };

  const pickFromCamera = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Cần quyền truy cập", "Hãy cho phép ứng dụng sử dụng camera.");
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      quality: 0.7,
      base64: true,
      allowsEditing: true,
    });
    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      setSelectedImage({
        uri: asset.uri,
        base64: extractBase64(asset),
        mimeType: asset.mimeType ?? "image/jpeg",
      });
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
  };

  const pickFromGallery = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: "images",
      quality: 0.7,
      base64: true,
      allowsEditing: true,
    });
    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      setSelectedImage({
        uri: asset.uri,
        base64: extractBase64(asset),
        mimeType: asset.mimeType ?? "image/jpeg",
      });
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
  };

  const handleAnalyze = async () => {
    if (!selectedImage || !selectedImage.base64) {
      Alert.alert("Chưa chọn ảnh", "Hãy chụp hoặc chọn ảnh để phân tích.");
      return;
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

    try {
      const result = await analyzeImage.mutateAsync({
        imageBase64: selectedImage.base64,
        mimeType: selectedImage.mimeType,
      });

      const name =
        sourceName.trim() ||
        (sourceType === "day"
          ? `Ngày ${new Date().toLocaleDateString("vi-VN")}`
          : sourceType === "novel"
          ? "Tiểu thuyết"
          : "Nguồn mới");

      const sourceId = await addWordsFromScan(result.words, name, sourceType);

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      router.push({
        pathname: "/scan-result",
        params: {
          sourceId,
          rawText: result.rawText,
          translation: result.translation,
        },
      });

      setSelectedImage(null);
      setSourceName("");
    } catch (err) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert("Lỗi phân tích", "Không thể phân tích ảnh. Hãy thử lại.");
    }
  };

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={[styles.content, { paddingTop: topPad + 16 }]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <Animated.View entering={FadeInDown.duration(400)}>
        <Text style={[styles.greeting, { color: colors.mutedForeground }]}>
          Học tiếng Trung
        </Text>
        <Text style={[styles.title, { color: colors.text }]}>
          Quét & Dịch
        </Text>
      </Animated.View>

      {/* Image Selection Area */}
      <Animated.View entering={FadeInDown.duration(400).delay(100)}>
        {selectedImage ? (
          <View style={[styles.imageContainer, { borderColor: colors.primary }]}>
            <Image
              source={{ uri: selectedImage.uri }}
              style={styles.selectedImage}
              resizeMode="contain"
            />
            <Pressable
              style={[styles.removeImage, { backgroundColor: colors.destructive }]}
              onPress={() => setSelectedImage(null)}
            >
              <Ionicons name="close" size={16} color="#FFF" />
            </Pressable>
          </View>
        ) : (
          <LinearGradient
            colors={[`${colors.primary}15`, `${colors.secondary}10`]}
            style={[styles.placeholder, { borderColor: colors.border }]}
          >
            <Ionicons name="image-outline" size={48} color={colors.mutedForeground} />
            <Text style={[styles.placeholderText, { color: colors.mutedForeground }]}>
              Chọn ảnh có chữ Hán để bắt đầu
            </Text>
          </LinearGradient>
        )}
      </Animated.View>

      {/* Action Buttons */}
      <Animated.View
        entering={FadeInDown.duration(400).delay(200)}
        style={styles.actionRow}
      >
        <AnimatedPressable
          style={[cameraStyle, styles.actionBtn, { backgroundColor: colors.primary }]}
          onPressIn={() => { cameraScale.value = withSpring(0.94); }}
          onPressOut={() => { cameraScale.value = withSpring(1); }}
          onPress={pickFromCamera}
        >
          <Ionicons name="camera" size={22} color="#FFF" />
          <Text style={styles.actionBtnText}>Chụp ảnh</Text>
        </AnimatedPressable>

        <AnimatedPressable
          style={[galleryStyle, styles.actionBtn, { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1.5 }]}
          onPressIn={() => { galleryScale.value = withSpring(0.94); }}
          onPressOut={() => { galleryScale.value = withSpring(1); }}
          onPress={pickFromGallery}
        >
          <Ionicons name="images-outline" size={22} color={colors.primary} />
          <Text style={[styles.actionBtnText, { color: colors.primary }]}>Thư viện</Text>
        </AnimatedPressable>
      </Animated.View>

      {/* Source Configuration */}
      {selectedImage && (
        <Animated.View entering={FadeIn.duration(300)} style={styles.sourceConfig}>
          <Text style={[styles.sectionLabel, { color: colors.text }]}>
            Lưu vào nhóm
          </Text>

          <View style={styles.typeRow}>
            {(["day", "novel", "custom"] as const).map((type) => {
              const labels = { day: "Theo ngày", novel: "Tiểu thuyết", custom: "Tùy chỉnh" };
              const icons = { day: "calendar-outline", novel: "book-outline", custom: "folder-outline" } as const;
              const active = sourceType === type;
              return (
                <Pressable
                  key={type}
                  style={[
                    styles.typeBtn,
                    {
                      backgroundColor: active ? colors.primary : colors.muted,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}
                  onPress={() => setSourceType(type)}
                >
                  <Ionicons
                    name={icons[type]}
                    size={14}
                    color={active ? "#FFF" : colors.mutedForeground}
                  />
                  <Text
                    style={[
                      styles.typeBtnText,
                      { color: active ? "#FFF" : colors.mutedForeground },
                    ]}
                  >
                    {labels[type]}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <TextInput
            style={[
              styles.sourceInput,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                color: colors.text,
              },
            ]}
            placeholder={
              sourceType === "day"
                ? `Ngày ${new Date().toLocaleDateString("vi-VN")}`
                : sourceType === "novel"
                ? "Tên tiểu thuyết..."
                : "Tên nhóm từ vựng..."
            }
            placeholderTextColor={colors.mutedForeground}
            value={sourceName}
            onChangeText={setSourceName}
          />
        </Animated.View>
      )}

      {/* Analyze Button */}
      {selectedImage && (
        <Animated.View entering={FadeIn.duration(300)}>
          <Pressable
            style={[
              styles.analyzeBtn,
              {
                backgroundColor:
                  analyzeImage.isPending ? colors.muted : colors.primary,
              },
            ]}
            onPress={handleAnalyze}
            disabled={analyzeImage.isPending}
          >
            {analyzeImage.isPending ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator color="#FFF" size="small" />
                <Text style={styles.analyzeBtnText}>Đang phân tích...</Text>
              </View>
            ) : (
              <View style={styles.loadingRow}>
                <Ionicons name="sparkles" size={20} color="#FFF" />
                <Text style={styles.analyzeBtnText}>Phân tích & Dịch</Text>
              </View>
            )}
          </Pressable>
        </Animated.View>
      )}

      {/* Tips */}
      {!selectedImage && (
        <Animated.View entering={FadeInDown.duration(400).delay(300)}>
          <View style={[styles.tipsCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.tipsTitle, { color: colors.text }]}>
              Mẹo sử dụng
            </Text>
            {[
              "Chụp ảnh sách, báo, hoặc biển hiệu tiếng Trung",
              "AI sẽ trích xuất từ vựng và dịch nghĩa",
              "Từ vựng được phân loại theo cấp độ HSK",
              "Luyện tập từ vựng với flashcard",
            ].map((tip, i) => (
              <View key={i} style={styles.tipRow}>
                <View style={[styles.tipDot, { backgroundColor: colors.primary }]} />
                <Text style={[styles.tipText, { color: colors.mutedForeground }]}>
                  {tip}
                </Text>
              </View>
            ))}
          </View>
        </Animated.View>
      )}

      <View style={{ height: Platform.OS === "web" ? 34 : 90 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingHorizontal: 20 },
  greeting: { fontSize: 14, fontWeight: "500", marginBottom: 4 },
  title: { fontSize: 32, fontWeight: "700", marginBottom: 24 },
  imageContainer: {
    borderRadius: 20,
    borderWidth: 2,
    borderStyle: "dashed",
    overflow: "hidden",
    marginBottom: 16,
    position: "relative",
  },
  selectedImage: { width: "100%", height: 260 },
  removeImage: {
    position: "absolute",
    top: 10,
    right: 10,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  placeholder: {
    height: 200,
    borderRadius: 20,
    borderWidth: 2,
    borderStyle: "dashed",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    marginBottom: 16,
  },
  placeholderText: { fontSize: 14, fontWeight: "500", textAlign: "center" },
  actionRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 20,
  },
  actionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
  },
  actionBtnText: { fontSize: 15, fontWeight: "600", color: "#FFF" },
  sourceConfig: { marginBottom: 16 },
  sectionLabel: { fontSize: 15, fontWeight: "600", marginBottom: 10 },
  typeRow: { flexDirection: "row", gap: 8, marginBottom: 12 },
  typeBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  typeBtnText: { fontSize: 12, fontWeight: "600" },
  sourceInput: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    fontSize: 15,
  },
  analyzeBtn: {
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: "center",
    marginBottom: 20,
  },
  analyzeBtnText: { color: "#FFF", fontSize: 17, fontWeight: "700" },
  loadingRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  tipsCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  tipsTitle: { fontSize: 15, fontWeight: "700", marginBottom: 4 },
  tipRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  tipDot: { width: 6, height: 6, borderRadius: 3, marginTop: 6 },
  tipText: { flex: 1, fontSize: 14, lineHeight: 20 },
});
