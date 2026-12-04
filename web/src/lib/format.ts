const rtf = new Intl.RelativeTimeFormat("tr", { numeric: "auto" });

export function timeAgo(iso: string): string {
  // API DateTime'ı 'Z' olmadan da gönderebilir (Kind=Unspecified); UTC kabul et.
  const t = new Date(/[zZ]|[+-]\d\d:\d\d$/.test(iso) ? iso : iso + "Z").getTime();
  const s = Math.round((t - Date.now()) / 1000);
  const abs = Math.abs(s);
  if (abs < 60) return rtf.format(s, "second");
  if (abs < 3600) return rtf.format(Math.round(s / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(s / 3600), "hour");
  if (abs < 86400 * 30) return rtf.format(Math.round(s / 86400), "day");
  return new Date(t).toLocaleDateString("tr-TR");
}
