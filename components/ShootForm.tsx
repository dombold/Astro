"use client";

import Link from "next/link";
import { startTransition, useActionState } from "react";
import { saveShoot } from "@/app/actions";

type Values = { id: string; title: string; takenOn: string; equipment: string; notes: string };

export default function ShootForm({ shoot }: { shoot?: Values }) {
  const [state, action, pending] = useActionState(saveShoot.bind(null, shoot?.id ?? null), undefined);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="mt-8 max-w-xl space-y-6"
    >
      <div>
        <label htmlFor="title" className="mb-1 block font-medium">
          Target or title
        </label>
        <input id="title" name="title" required maxLength={120} defaultValue={shoot?.title} className="input" />
      </div>
      <div>
        <label htmlFor="takenOn" className="mb-1 block font-medium">
          Date taken <span className="font-normal text-dim">(optional)</span>
        </label>
        <input id="takenOn" name="takenOn" type="date" defaultValue={shoot?.takenOn} className="input max-w-52" />
      </div>
      <div>
        <label htmlFor="equipment" className="mb-1 block font-medium">
          Equipment <span className="font-normal text-dim">(optional)</span>
        </label>
        <input id="equipment" name="equipment" maxLength={500} defaultValue={shoot?.equipment} className="input" />
      </div>
      <div>
        <label htmlFor="notes" className="mb-1 block font-medium">
          Notes <span className="font-normal text-dim">(optional)</span>
        </label>
        <textarea
          id="notes"
          name="notes"
          rows={6}
          maxLength={5000}
          defaultValue={shoot?.notes}
          aria-describedby="notes-hint"
          className="input"
        />
        <p id="notes-hint" className="mt-1 text-dim">
          Exposures, location, sky conditions, processing steps.
        </p>
      </div>
      <p role="alert" className="text-torch-bright empty:hidden">
        {state?.error}
      </p>
      <div className="flex gap-3">
        <button type="submit" disabled={pending} className="btn btn-primary">
          {pending ? "Saving…" : shoot ? "Save changes" : "Create shoot"}
        </button>
        <Link href={shoot ? `/shoots/${shoot.id}` : "/shoots"} className="btn">
          Cancel
        </Link>
      </div>
    </form>
  );
}
