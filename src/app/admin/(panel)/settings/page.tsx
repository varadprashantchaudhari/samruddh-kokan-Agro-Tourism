import Image from "next/image";
import { getSettings } from "@/lib/data";
import { removeSettingPhoto, saveSettings } from "../../actions";
import { SubmitButton } from "../SubmitButton";

function PhotoField({ name, label, url, round }: { name: string; label: string; url?: string; round?: boolean }) {
  return (
    <div className="rounded-xl bg-sand-2/60 p-4">
      <p className="mb-3 text-sm font-semibold">{label}</p>
      <div className="flex flex-wrap items-center gap-4">
        <div className={`pattern-palm relative h-28 shrink-0 overflow-hidden ${round ? "w-28 rounded-full" : "w-44 rounded-xl"}`}>
          {url && <Image src={url} alt="" fill className="object-cover" sizes="176px" />}
        </div>
        <input name={name} type="file" accept="image/*" className="max-w-xs" />
      </div>
    </div>
  );
}

export default async function SettingsAdmin() {
  const s = await getSettings();
  return (
    <>
      <h1 className="text-3xl text-palm-dark">My photo & home page · माझा फोटो</h1>
      <p className="mt-2 text-ink-soft">
        Your photo and name show in the “About us” section of the home page. The main photo replaces the drawing at the top.
      </p>

      <form action={saveSettings} className="mt-6 grid gap-5 rounded-2xl bg-card p-6 ring-1 ring-line sm:grid-cols-2">
        <PhotoField name="ownerPhoto" label="Owner photo · मालकाचा फोटो" url={s.ownerPhoto} round />
        <PhotoField name="heroPhoto" label="Main home page photo · मुख्य फोटो" url={s.heroPhoto} />
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">Owner name (English)</span>
          <input name="ownerNameEn" defaultValue={s.ownerNameEn} />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">मालकाचे नाव (मराठी)</span>
          <input name="ownerNameMr" defaultValue={s.ownerNameMr} />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">A few words about you (English)</span>
          <textarea name="ownerBioEn" rows={4} defaultValue={s.ownerBioEn} />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">तुमच्याबद्दल थोडक्यात (मराठी)</span>
          <textarea name="ownerBioMr" rows={4} defaultValue={s.ownerBioMr} />
        </label>
        <SubmitButton className="sm:col-span-2">Save · सेव्ह करा</SubmitButton>
      </form>

      <div className="mt-4 flex flex-wrap gap-3">
        {s.ownerPhoto && (
          <form action={removeSettingPhoto}>
            <input type="hidden" name="key" value="ownerPhoto" />
            <button className="text-sm font-semibold text-red-700">Remove owner photo</button>
          </form>
        )}
        {s.heroPhoto && (
          <form action={removeSettingPhoto}>
            <input type="hidden" name="key" value="heroPhoto" />
            <button className="text-sm font-semibold text-red-700">Remove main photo</button>
          </form>
        )}
      </div>
    </>
  );
}
