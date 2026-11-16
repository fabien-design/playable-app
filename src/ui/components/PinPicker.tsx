import { useState } from "react";
import { Modal, Platform, StyleSheet, Text, View } from "react-native";
import MapView, { Marker, PROVIDER_DEFAULT, PROVIDER_GOOGLE } from "react-native-maps";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { getLastMapCenter } from "@/data/mapCenter";
import { mapStyle } from "@/ui/mapStyle";

import { colors, radius, space, type } from "../tokens";
import { Button } from "./Button";

type Spot = { lat: number; lng: number };

type Props = {
  visible: boolean;
  venueName: string;
  initial?: Spot;
  onConfirm: (spot: Spot) => void;
  onCancel: () => void;
};

export function PinPicker({ visible, ...rest }: Props) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={rest.onCancel}>
      {visible ? <PinPickerBody {...rest} /> : null}
    </Modal>
  );
}

function PinPickerBody({ venueName, initial, onConfirm, onCancel }: Omit<Props, "visible">) {
  const insets = useSafeAreaInsets();
  const [spot, setSpot] = useState<Spot>(initial ?? getLastMapCenter());

  return (
      <View style={styles.screen}>
        <MapView
          style={StyleSheet.absoluteFill}
          provider={Platform.OS === "android" ? PROVIDER_GOOGLE : PROVIDER_DEFAULT}
          customMapStyle={Platform.OS === "android" ? mapStyle : undefined}
          initialRegion={{ latitude: spot.lat, longitude: spot.lng, latitudeDelta: 0.004, longitudeDelta: 0.004 }}
          onPress={(e) => setSpot({ lat: e.nativeEvent.coordinate.latitude, lng: e.nativeEvent.coordinate.longitude })}
          toolbarEnabled={false}
        >
          <Marker
            coordinate={{ latitude: spot.lat, longitude: spot.lng }}
            draggable
            title={venueName}
            onDragEnd={(e) => setSpot({ lat: e.nativeEvent.coordinate.latitude, lng: e.nativeEvent.coordinate.longitude })}
          />
        </MapView>
        <View style={[styles.hint, { top: insets.top + space.md }]}>
          <Text style={styles.hintText}>Drag the pin onto the court</Text>
        </View>
        <View style={[styles.actions, { paddingBottom: insets.bottom + space.md }]}>
          <Button label="Use this spot" accessibilityLabel="Use this spot" onPress={() => onConfirm(spot)} />
          <Button label="Cancel" accessibilityLabel="Cancel" variant="secondary" onPress={onCancel} />
        </View>
      </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  hint: { position: "absolute", left: space.lg, right: space.lg, backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.md, alignItems: "center" },
  hintText: { ...type.small, color: colors.ink },
  actions: { position: "absolute", left: space.lg, right: space.lg, bottom: 0, gap: space.sm },
});
