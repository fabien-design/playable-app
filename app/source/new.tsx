import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { router } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { extractFromImage, extractFromText } from "@/ai/extract";
import type { VenueExtraction } from "@/ai/extraction";
import { htmlToText } from "@/ai/sourceText";
import { geocodeAddress } from "@/data/geocode";
import { saveExtractionToApp } from "@/data/ingest";
import { getLastMapCenter } from "@/data/mapCenter";
import { Button } from "@/ui/components/Button";
import { ExtractionReview } from "@/ui/components/ExtractionReview";
import { SegmentedControl } from "@/ui/components/SegmentedControl";
import { colors, minTouch, radius, space, type } from "@/ui/tokens";

type Mode = "link" | "text" | "photo";
const MODES: readonly { value: Mode; label: string }[] = [
  { value: "link", label: "Link" },
  { value: "text", label: "Text" },
  { value: "photo", label: "Photo" },
];

type Result = { extraction: VenueExtraction; sourceUrl: string; sourceName: string };

export default function AddFromSource() {
  const [mode, setMode] = useState<Mode>("link");
  const [url, setUrl] = useState("");
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  const run = async (job: () => Promise<Result | null>) => {
    setLoading(true);
    setError(false);
    try {
      const r = await job();
      if (r) setResult(r);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  const readLink = () =>
    run(async () => {
      const u = url.trim();
      const host = new URL(u).hostname;
      const res = await fetch(u);
      const html = await res.text();
      const extraction = await extractFromText(htmlToText(html), { sourceUrl: u, sourceName: host });
      return { extraction, sourceUrl: u, sourceName: host };
    });

  const readText = () =>
    run(async () => {
      const extraction = await extractFromText(text, { sourceUrl: "about:text", sourceName: "Pasted text" });
      return { extraction, sourceUrl: "about:text", sourceName: "Pasted text" };
    });

  const readPhoto = () =>
    run(async () => {
      const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], base64: true, quality: 0.7 });
      if (picked.canceled) return null;
      const asset = picked.assets[0];
      if (!asset?.base64) throw new Error("no image");
      const extraction = await extractFromImage(asset.base64, asset.mimeType ?? "image/jpeg");
      return { extraction, sourceUrl: "about:photo", sourceName: "Photo" };
    });

  type Venue = VenueExtraction["venues"][number];

  const askPlacement = (name: string) =>
    new Promise<{ lat: number; lng: number } | null>((resolve) => {
      const center = () => resolve(getLastMapCenter());
      Alert.alert(`Where is ${name}?`, "We could not find this address on the map.", [
        { text: "Place at the map center", onPress: center },
        {
          text: "Use my location",
          onPress: async () => {
            try {
              const perm = await Location.getForegroundPermissionsAsync();
              if (perm.status !== "granted") return center();
              const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
              resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude });
            } catch {
              center();
            }
          },
        },
        { text: "Cancel", style: "cancel", onPress: () => resolve(null) },
      ]);
    });

  const placeVenues = async (venues: Venue[]): Promise<Venue[] | null> => {
    const out: Venue[] = [];
    for (const v of venues) {
      if (v.lat !== undefined && v.lng !== undefined) {
        out.push(v);
        continue;
      }
      let pos = null;
      if (v.address) {
        const query = /[A-Z]{2}|Massachusetts/.test(v.address) ? v.address : `${v.address}, MA`;
        pos = await geocodeAddress(query);
      }
      if (!pos) pos = await askPlacement(v.name);
      if (!pos) return null;
      out.push({ ...v, lat: pos.lat, lng: pos.lng });
    }
    return out;
  };

  const confirm = async (original: VenueExtraction) => {
    if (!result) return;
    try {
      const placed = await placeVenues(original.venues);
      if (!placed) return;
      const e = { ...original, venues: placed };
      const saved = await saveExtractionToApp(e, { sourceUrl: result.sourceUrl, sourceName: result.sourceName });
      const first = saved.venues[0]?.venueId;
      if (first) router.replace({ pathname: "/venue/[id]", params: { id: first } });
      else Alert.alert("Nothing was added", saved.skipped.join("\n") || "No Venue could be saved.");
    } catch {
      setError(true);
      setResult(null);
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.navy700} />
          <Text style={styles.body}>AI is reading the source…</Text>
        </View>
      ) : result ? (
        <ExtractionReview
          extraction={result.extraction}
          sourceName={result.sourceName}
          onConfirm={confirm}
          onCancel={() => setResult(null)}
        />
      ) : (
        <>
          <SegmentedControl
            options={MODES}
            value={mode}
            onChange={(m) => {
              setMode(m);
              setError(false);
            }}
          />
          {error ? <Text style={styles.error}>AI could not read this source</Text> : null}
          {mode === "link" ? (
            <>
              <TextInput
                value={url}
                onChangeText={setUrl}
                placeholder="https://example.org/venue"
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                accessibilityLabel="Link to a page"
                style={styles.input}
              />
              <Button label="Read link" onPress={readLink} disabled={url.trim().length === 0} />
            </>
          ) : mode === "text" ? (
            <>
              <TextInput
                value={text}
                onChangeText={setText}
                placeholder="Paste text about a Venue"
                multiline
                accessibilityLabel="Text about a Venue"
                style={[styles.input, styles.multiline]}
              />
              <Button label="Read text" onPress={readText} disabled={text.trim().length === 0} />
            </>
          ) : (
            <Button label="Choose a photo" icon="image" onPress={readPhoto} />
          )}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.md },
  center: { alignItems: "center", gap: space.md, paddingVertical: space.xxl },
  body: { ...type.small, color: colors.ink },
  error: { ...type.small, color: colors.noText },
  input: {
    minHeight: minTouch,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    padding: space.md,
    color: colors.ink,
  },
  multiline: { minHeight: 160, textAlignVertical: "top" },
});
