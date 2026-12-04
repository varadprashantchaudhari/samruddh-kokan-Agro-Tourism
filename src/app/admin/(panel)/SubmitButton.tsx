"use client";

import { useFormStatus } from "react-dom";

export function SubmitButton({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button disabled={pending} className={`btn btn-primary disabled:opacity-60 ${className}`}>
      {pending ? "Saving… / सेव्ह होत आहे…" : children}
    </button>
  );
}
