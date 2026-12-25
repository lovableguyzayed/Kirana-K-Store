const indiaTime = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/**
 * Whether a shop's opening hours ("HH:MM", Indian time) include a moment.
 * Hours may run past midnight. Same rule as the app's isShopCurrentlyOpen.
 */
export function isWithinHours(openTime: string, closeTime: string, now = new Date()): boolean {
  const time = indiaTime.format(now);
  return closeTime < openTime
    ? time >= openTime || time < closeTime
    : time >= openTime && time < closeTime;
}
