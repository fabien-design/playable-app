import type { ReactNode } from "react";
import { View } from "react-native";

import type { ResultItem } from "../../domain/sponsored";
import { space } from "../tokens";
import { FeaturedTag } from "./FeaturedTag";

type Props<T, A> = {
  items: ResultItem<T, A>[];
  renderResult: (item: T, rank: number) => ReactNode;
  renderFeatured: (item: T) => ReactNode;
  renderAd: (card: A) => ReactNode;
};

/** Renders items in the given order; never reorders. */
export function ResultsList<T, A>({ items, renderResult, renderFeatured, renderAd }: Props<T, A>) {
  return (
    <>
      {items.map((it, i) => {
        if (it.kind === "featured")
          return (
            <View key={`f${i}`} style={{ gap: space.xs }}>
              <FeaturedTag />
              {renderFeatured(it.item)}
            </View>
          );
        if (it.kind === "ad") return <View key={`a${i}`}>{renderAd(it.card)}</View>;
        return <View key={`r${i}`}>{renderResult(it.item, it.rank)}</View>;
      })}
    </>
  );
}
