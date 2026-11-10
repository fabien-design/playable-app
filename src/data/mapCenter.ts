// The Map's last center, so Profile can set Home / Work "from the map center". In memory only.
import { BOSTON_CENTER, type LatLng } from "@/domain/distance";

let center: LatLng = BOSTON_CENTER;

export function setLastMapCenter(c: LatLng) {
  center = c;
}

export function getLastMapCenter(): LatLng {
  return center;
}
