// Simulated ads (ADR-0026): launch ad, an ad every 10 counted taps, Premium removes them.
import { router, usePathname } from "expo-router";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { View, type GestureResponderEvent } from "react-native";

import { useActivePlayer } from "@/data/hooks";
import { isPremium as playerIsPremium } from "@/domain/premium";
import { isTap, onTap, pickCreative, START_COUNTER, type AdCreative } from "@/domain/ads";

import { AdInterstitial } from "./AdInterstitial";

type Ctx = { adsOn: boolean; nextCreative: () => AdCreative };
const AdContext = createContext<Ctx>({ adsOn: false, nextCreative: () => pickCreative(0) });

/** Whether this Player sees ads, and the creative to show in a banner. */
export function useAds(): Ctx {
  return useContext(AdContext);
}

const LAUNCH_DELAY_MS = 900;

export function AdProvider({ children }: { children: ReactNode }) {
  const player = useActivePlayer();
  const loaded = player !== null;
  const premium = playerIsPremium(player);
  const pathname = usePathname();
  const [ad, setAd] = useState<AdCreative | null>(null);
  const counter = useRef(START_COUNTER);
  const shownCount = useRef(0);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const launchDone = useRef(false);

  const show = useCallback(() => {
    setAd(pickCreative(shownCount.current));
    shownCount.current += 1;
  }, []);

  // One ad at launch, once the Player is loaded (Premium Players skip it).
  useEffect(() => {
    if (!loaded || launchDone.current) return;
    launchDone.current = true;
    if (premium) return;
    const t = setTimeout(show, LAUNCH_DELAY_MS);
    return () => clearTimeout(t);
  }, [loaded, premium, show]);

  const onTouchStart = (e: GestureResponderEvent) => {
    touchStart.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
  };
  const onTouchEnd = (e: GestureResponderEvent) => {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start || !isTap(start, { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY })) return;
    const r = onTap(counter.current, pathname, { isPremium: premium || !loaded, adOpen: ad !== null });
    counter.current = r.counter;
    if (r.showAd) setTimeout(show, 250); // let the tap's own action happen first
  };

  const banners = useRef(0);
  const nextCreative = useCallback(() => pickCreative(++banners.current), []);

  return (
    <AdContext.Provider value={{ adsOn: loaded && !premium, nextCreative }}>
      <View style={{ flex: 1 }} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        {children}
      </View>
      <AdInterstitial
        ad={ad}
        onClose={() => setAd(null)}
        onRemoveAds={() => {
          setAd(null);
          router.push("/premium");
        }}
      />
    </AdContext.Provider>
  );
}
