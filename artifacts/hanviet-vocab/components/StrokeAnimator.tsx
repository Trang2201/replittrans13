import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, {
  useAnimatedProps,
  useSharedValue,
  withDelay,
  withTiming,
  Easing,
  runOnJS,
  type SharedValue,
} from "react-native-reanimated";
import Svg, { Path, G } from "react-native-svg";
import { useColors } from "@/hooks/useColors";

const AnimatedPath = Animated.createAnimatedComponent(Path);

const HANZI_SIZE = 1024;
const DISPLAY_SIZE = 140;
const SCALE = DISPLAY_SIZE / HANZI_SIZE;
const STROKE_DURATION = 600;
const DELAY_BETWEEN = 120;

interface StrokeData {
  strokes: string[];
  medians: number[][][];
}

async function fetchCharData(char: string): Promise<StrokeData | null> {
  try {
    const codePoint = char.codePointAt(0)!.toString(16).padStart(5, "0");
    const res = await fetch(
      `https://cdn.jsdelivr.net/npm/hanzi-writer-data@latest/${codePoint}.json`
    );
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

function estimatePathLength(path: string): number {
  const nums = path.match(/-?\d+\.?\d*/g)?.map(Number) ?? [];
  let length = 0;
  for (let i = 0; i + 1 < nums.length; i += 2) {
    length += Math.sqrt(nums[i] ** 2 + nums[i + 1] ** 2);
  }
  return Math.max(length, 800);
}

interface SingleStrokeProps {
  d: string;
  progress: SharedValue<number>;
  color: string;
}

function SingleStroke({ d, progress, color }: SingleStrokeProps) {
  const pathLen = estimatePathLength(d);

  const animProps = useAnimatedProps(() => ({
    strokeDashoffset: pathLen * (1 - progress.value),
  }));

  return (
    <AnimatedPath
      d={d}
      fill={color}
      stroke={color}
      strokeWidth={0}
      strokeDasharray={[pathLen, pathLen]}
      animatedProps={animProps}
      fillOpacity={progress.value}
    />
  );
}

interface CharAnimatorProps {
  data: StrokeData;
  playing: boolean;
  onDone: () => void;
  strokeColor: string;
  outlineColor: string;
}

function CharAnimator({
  data,
  playing,
  onDone,
  strokeColor,
  outlineColor,
}: CharAnimatorProps) {
  const progresses = useRef(
    data.strokes.map(() => {
      // eslint-disable-next-line react-hooks/rules-of-hooks
      return useSharedValue(0);
    })
  ).current;

  useEffect(() => {
    if (!playing) return;

    progresses.forEach((p) => {
      p.value = 0;
    });

    progresses.forEach((p, i) => {
      const delay = i * (STROKE_DURATION + DELAY_BETWEEN);
      const isLast = i === progresses.length - 1;
      p.value = withDelay(
        delay,
        withTiming(1, { duration: STROKE_DURATION, easing: Easing.out(Easing.quad) }, (finished) => {
          if (finished && isLast) runOnJS(onDone)();
        })
      );
    });
  }, [playing]);

  return (
    <Svg
      width={DISPLAY_SIZE}
      height={DISPLAY_SIZE}
      viewBox={`0 0 ${HANZI_SIZE} ${HANZI_SIZE}`}
    >
      <G transform={`scale(1, -1) translate(0, -${HANZI_SIZE})`}>
        {/* Outline — all strokes faintly */}
        {data.strokes.map((d, i) => (
          <Path key={`out-${i}`} d={d} fill={outlineColor} fillOpacity={0.15} />
        ))}
        {/* Animated strokes */}
        {data.strokes.map((d, i) => (
          <SingleStroke
            key={`stroke-${i}`}
            d={d}
            progress={progresses[i]}
            color={strokeColor}
          />
        ))}
      </G>
    </Svg>
  );
}

interface Props {
  hanzi: string;
}

export default function StrokeAnimator({ hanzi }: Props) {
  const colors = useColors();
  const chars = Array.from(hanzi).filter((c) => /[\u4e00-\u9fff\u3400-\u4dbf]/.test(c));
  const [charDataMap, setCharDataMap] = useState<Record<string, StrokeData | null>>({});
  const [loading, setLoading] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [doneCount, setDoneCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setPlaying(false);

    Promise.all(
      chars.map(async (ch) => {
        const data = await fetchCharData(ch);
        return { ch, data };
      })
    ).then((results) => {
      if (cancelled) return;
      const map: Record<string, StrokeData | null> = {};
      results.forEach(({ ch, data }) => { map[ch] = data; });
      setCharDataMap(map);
      setLoading(false);
      setTimeout(() => setPlaying(true), 400);
    });

    return () => { cancelled = true; };
  }, [hanzi]);

  const handleDone = () => {
    setDoneCount((n) => n + 1);
  };

  useEffect(() => {
    const validChars = chars.filter((c) => charDataMap[c] != null);
    if (!loading && doneCount >= validChars.length && validChars.length > 0) {
      setPlaying(false);
    }
  }, [doneCount, loading]);

  const handleReplay = () => {
    setDoneCount(0);
    setPlaying(false);
    setTimeout(() => setPlaying(true), 80);
  };

  if (chars.length === 0) return null;

  return (
    <View style={styles.wrapper}>
      {loading ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator color={colors.primary} size="small" />
          <Text style={[styles.loadingText, { color: colors.mutedForeground }]}>
            Đang tải dữ liệu nét chữ...
          </Text>
        </View>
      ) : (
        <>
          <View style={styles.charsRow}>
            {chars.map((ch) => {
              const data = charDataMap[ch];
              if (!data) {
                return (
                  <View key={ch} style={[styles.noDataBox, { borderColor: colors.border }]}>
                    <Text style={[styles.noDataChar, { color: colors.mutedForeground }]}>{ch}</Text>
                    <Text style={[styles.noDataHint, { color: colors.mutedForeground }]}>
                      Không có dữ liệu
                    </Text>
                  </View>
                );
              }
              return (
                <View
                  key={ch}
                  style={[styles.charBox, { borderColor: `${colors.primary}33`, backgroundColor: colors.background }]}
                >
                  <CharAnimator
                    data={data}
                    playing={playing}
                    onDone={handleDone}
                    strokeColor={colors.primary}
                    outlineColor={colors.mutedForeground}
                  />
                  <Text style={[styles.strokeCount, { color: colors.mutedForeground }]}>
                    {data.strokes.length} nét
                  </Text>
                </View>
              );
            })}
          </View>

          <View style={styles.controls}>
            <Pressable
              style={[styles.replayBtn, { backgroundColor: colors.primary }]}
              onPress={handleReplay}
            >
              <Text style={styles.replayText}>▶ Phát lại</Text>
            </Pressable>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    padding: 16,
    alignItems: "center",
    gap: 16,
  },
  loadingBox: {
    paddingVertical: 24,
    alignItems: "center",
    gap: 10,
  },
  loadingText: {
    fontSize: 13,
  },
  charsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 12,
  },
  charBox: {
    alignItems: "center",
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 8,
    gap: 4,
  },
  strokeCount: {
    fontSize: 11,
    fontWeight: "600",
  },
  noDataBox: {
    width: DISPLAY_SIZE,
    height: DISPLAY_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    borderWidth: 1.5,
    gap: 6,
  },
  noDataChar: {
    fontSize: 48,
    fontWeight: "700",
  },
  noDataHint: {
    fontSize: 11,
  },
  controls: {
    flexDirection: "row",
    gap: 10,
  },
  replayBtn: {
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 20,
  },
  replayText: {
    color: "#FFF",
    fontSize: 14,
    fontWeight: "700",
  },
});
