"use client";

import { startTransition, useActionState } from "react";
import { openObject } from "@/app/actions";

export default function OpenObjectForm() {
  const [state, action, pending] = useActionState(openObject, undefined);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="max-w-xl"
    >
      <label htmlFor="object" className="mb-1 block font-medium">
        M or NGC number and common name
      </label>
      <div className="flex flex-wrap gap-3">
        <input id="object" name="object" required maxLength={120} placeholder="M 42 Orion Nebula" className="input min-w-0 flex-1 basis-56" />
        <button type="submit" disabled={pending} className="btn">
          {pending ? "Opening…" : "Continue"}
        </button>
      </div>
      <p role="alert" className="mt-2 text-torch-bright empty:hidden">
        {state?.error}
      </p>
    </form>
  );
}
