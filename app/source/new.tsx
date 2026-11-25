import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { router } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { BACKUP_PAGE_EXTRACTION, BACKUP_PHOTO_EXTRACTION, noVenues, withBackup } from "@/ai/backup";
import { extractFromImage, extractFromText } from "@/ai/extract";
import type { VenueExtraction } from "@/ai/extraction";
import { htmlToText } from "@/ai/sourceText";
import { geocodeVenue } from "@/data/geocode";
import { saveExtractionToApp } from "@/data/ingest";
import { getLastMapCenter } from "@/data/mapCenter";
import { useSharedSources } from "@/data/sources";
import { Button } from "@/ui/components/Button";
import { ExtractionReview } from "@/ui/components/ExtractionReview";
import { PinPicker } from "@/ui/components/PinPicker";
import { SegmentedControl } from "@/ui/components/SegmentedControl";
import { SharedLinkWarning } from "@/ui/components/SharedLinkWarning";
import { SharedSourcesAccordion } from "@/ui/components/SharedSourcesAccordion";
import { colors, minTouch, radius, space, type } from "@/ui/tokens";

type Mode = "link" | "text" | "photo";
const MODES: readonly { value: Mode; label: string }[] = [
  { value: "link", label: "Link" },
  { value: "text", label: "Text" },
  { value: "photo", label: "Photo" },
];

type Placement = { lat: number; lng: number; label: string } | null;
type Result = { extraction: VenueExtraction; sourceUrl: string; sourceName: string };

export default function AddFromSource() {
  const shared = useSharedSources();
  const [mode, setMode] = useState<Mode>("link");
  const [url, setUrl] = useState("");
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [placements, setPlacements] = useState<Placement[]>([]);
  const [moving, setMoving] = useState<number | null>(null);

  const run = async (job: () => Promise<Result | null>) => {
    setLoading(true);
    setError(false);
    try {
      const r = await job();
      if (r) {
        const found: Placement[] = [];
        const venues: VenueExtraction["venues"] = [];
        for (const v of r.extraction.venues) {
          if (v.lat !== undefined && v.lng !== undefined) {
            found.push({ lat: v.lat, lng: v.lng, label: v.address ?? "From the source" });
            venues.push(v);
          } else {
            const hit = await geocodeVenue({ name: v.name, address: v.address });
            found.push(hit ? { lat: hit.lat, lng: hit.lng, label: hit.label } : null);
            venues.push(hit ? { ...v, lat: hit.lat, lng: hit.lng } : v);
          }
        }
        setPlacements(found);
        setResult({ ...r, extraction: { ...r.extraction, venues } });
      }
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  const readLink = () =>
    run(async () => {
      const u = url.trim();
      let host = "Web page";
      try {
        host = new URL(u).hostname;
      } catch {
        // not a valid URL: the backup answer still uses it as the source
      }
      // Demo: a page that can't be fetched or read by Gemini gets the backup answer (ADR-0024).
      const extraction = await withBackup(
        `extract link: ${host}`,
        async () => {
          const res = await fetch(u);
          const html = await res.text();
          return extractFromText(htmlToText(html), { sourceUrl: u, sourceName: host });
        },
        BACKUP_PAGE_EXTRACTION,
        noVenues,
      );
      return { extraction, sourceUrl: u, sourceName: host };
    });

  const readText = () =>
    run(async () => {
      const extraction = await withBackup(
        "extract text: Pasted text",
        () => extractFromText(text, { sourceUrl: "about:text", sourceName: "Pasted text" }),
        BACKUP_PAGE_EXTRACTION,
        noVenues,
      );
      return { extraction, sourceUrl: "about:text", sourceName: "Pasted text" };
    });

  const readPhoto = () =>
    run(async () => {
      const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], base64: true, quality: 0.7 });
      if (picked.canceled) return null;
      const asset = picked.assets[0];
      // Demo: if Gemini can't read the photo, the backup answer matches the demo photo,
      // the Riverside Park Tennis Courts sign in assets/demo/ (ADR-0024).
      const extraction = await withBackup(
        "extract image",
        async () => {
          if (!asset?.base64) throw new Error("no image");
          return extractFromImage(asset.base64, asset.mimeType ?? "image/jpeg");
        },
        BACKUP_PHOTO_EXTRACTION,
        noVenues,
      );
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
      const pos = await askPlacement(v.name);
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
          placements={placements}
          onMovePin={setMoving}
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
              <SharedLinkWarning url={url} sources={shared} />
              <SharedSourcesAccordion sources={shared} />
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
      <PinPicker
        visible={moving !== null}
        venueName={moving !== null ? (result?.extraction.venues[moving]?.name ?? "") : ""}
        initial={moving !== null ? (placements[moving] ?? undefined) : undefined}
        onConfirm={(spot) => {
          if (moving !== null) {
            setPlacements((p) => p.map((x, i) => (i === moving ? { ...spot, label: "Placed by you" } : x)));
            setResult((r) =>
              r
                ? {
                    ...r,
                    extraction: {
                      ...r.extraction,
                      venues: r.extraction.venues.map((v, i) => (i === moving ? { ...v, lat: spot.lat, lng: spot.lng } : v)),
                    },
                  }
                : r,
            );
          }
          setMoving(null);
        }}
        onCancel={() => setMoving(null)}
      />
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
