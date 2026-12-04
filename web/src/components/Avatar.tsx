/* eslint-disable @next/next/no-img-element */
export function Avatar({ name, src, size = 40 }: { name: string; src?: string | null; size?: number }) {
  const style = { width: size, height: size };
  if (src) return <img src={src} alt="" style={style} className="shrink-0 rounded-full bg-brand-100 object-cover" />;
  return (
    <div
      style={{ ...style, fontSize: size * 0.42 }}
      className="grid shrink-0 place-items-center rounded-full bg-brand-100 font-semibold uppercase text-brand-700"
      aria-hidden
    >
      {name.charAt(0)}
    </div>
  );
}
