"use client";

import Image from "next/image";
import { useState } from "react";

export function RoomPhotos({ photos, alt }: { photos: string[]; alt: string }) {
  const [i, setI] = useState(0);
  if (!photos.length) {
    return <div className="pattern-palm grid aspect-[16/10] place-items-center rounded-2xl text-6xl">🏡</div>;
  }
  return (
    <div>
      <div className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-sand-2">
        <Image src={photos[i]} alt={alt} fill priority className="object-cover" sizes="(min-width: 1024px) 60vw, 100vw" />
        {photos.length > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous photo"
              onClick={() => setI((i - 1 + photos.length) % photos.length)}
              className="absolute left-3 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/85 text-xl shadow"
            >
              ‹
            </button>
            <button
              type="button"
              aria-label="Next photo"
              onClick={() => setI((i + 1) % photos.length)}
              className="absolute right-3 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/85 text-xl shadow"
            >
              ›
            </button>
          </>
        )}
      </div>
      {photos.length > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {photos.map((p, n) => (
            <button
              key={p}
              type="button"
              onClick={() => setI(n)}
              className={`relative h-16 w-24 shrink-0 overflow-hidden rounded-lg ring-2 ${n === i ? "ring-laterite" : "ring-transparent"}`}
            >
              <Image src={p} alt="" fill className="object-cover" sizes="96px" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
