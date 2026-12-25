import { useEffect, useState } from "react";
import { Camera, X } from "lucide-react";
import { useI18n } from "@/lib/i18n";

/** The photo types an ID photo may be; the app shrinks each before upload. */
export const PHOTO_ACCEPT = "image/jpeg,image/png,image/webp";

function useObjectUrl(file: File | null): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!file) {
      setUrl(null);
      return;
    }
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  return url;
}

/** One side of a document: an empty box to tap, or the photo with Change and Remove. */
export function PhotoSlot({ label, file, onPick }: { label: string; file: File | null; onPick: (file: File | null) => void }) {
  const { t } = useI18n();
  const preview = useObjectUrl(file);
  const input = (
    <input
      type="file"
      accept={PHOTO_ACCEPT}
      className="sr-only"
      onChange={(e) => {
        const next = e.target.files?.[0];
        if (next) onPick(next);
        e.target.value = "";
      }}
    />
  );

  return (
    <div className="min-w-0">
      <p className="mb-1.5 text-xs font-medium text-slate-600">{label}</p>
      {file && preview ? (
        <div className="relative">
          <label className="block cursor-pointer overflow-hidden rounded-xl ring-1 ring-slate-200 focus-within:ring-2 focus-within:ring-brand-600">
            <img src={preview} alt={label} className="aspect-[3/2] w-full bg-slate-100 object-cover" />
            <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-scrim/70 to-transparent px-2 pb-1.5 pt-4 text-[11px] font-semibold text-white">
              {t("kycChangePhoto")}
            </span>
            {input}
          </label>
          <button
            type="button"
            onClick={() => onPick(null)}
            aria-label={t("kycRemovePhoto")}
            title={t("kycRemovePhoto")}
            className="absolute right-1.5 top-1.5 rounded-full bg-scrim/60 p-1 text-white transition-colors hover:bg-scrim/80"
          >
            <X className="h-3.5 w-3.5" aria-hidden />
          </button>
        </div>
      ) : (
        <label className="flex aspect-[3/2] cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/60 text-slate-500 transition-colors hover:border-brand-300 hover:bg-brand-50/40 hover:text-brand-700 focus-within:border-brand-500">
          <Camera className="h-5 w-5" aria-hidden />
          <span className="text-xs font-semibold">{t("kycAddPhoto")}</span>
          {input}
        </label>
      )}
    </div>
  );
}
