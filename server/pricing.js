// Les prix viennent de la même grille que le site (src/data) : une seule source de vérité.
import { bookingPrice } from "../src/data/routes.ts";
import { vehicles } from "../src/data/vehicles.ts";

export function findVehicle(name) {
  const key = String(name).trim().toLowerCase();
  return vehicles.find((v) => v.slug === key || v.name.toLowerCase() === key);
}

/** Prix TTC en euros, ou `undefined` si le trajet est sur devis. */
export function priceFor(from, to, vehicleName, extraVan = false) {
  const vehicle = findVehicle(vehicleName);
  return vehicle ? bookingPrice(from, to, vehicle.slug, extraVan) : undefined;
}
