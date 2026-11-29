export default function BrandLogo({ inverse = false }) {
  return (
    <span className="inline-flex items-center gap-2">
      <img alt="" aria-hidden="true" className="h-8 w-8 shrink-0" src="/cursus-mark.svg" />
      <span
        className={`font-serif text-[22px] font-medium leading-none tracking-[-0.045em] ${
          inverse ? "text-paper" : "text-ink"
        }`}
      >
        Cursus
      </span>
    </span>
  );
}
