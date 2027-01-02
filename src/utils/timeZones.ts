// "America/North_Dakota/New_Salem" is too wide for the field on a phone: the
// country or state says enough without its continent.
const labelOf = (zone: string) => zone.split("/").slice(-2).join("/");

export const TIME_ZONE_OPTIONS = Intl.supportedValuesOf("timeZone").map((zone) => ({ value: zone, label: labelOf(zone) }));
