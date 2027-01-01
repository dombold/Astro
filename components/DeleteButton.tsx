"use client";

import { useState, useTransition } from "react";
import { deletePhoto } from "@/app/actions";

type Props = { id: string; name: string };

export default function DeleteButton({ id, name }: Props) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  return (
    <>
      <button
        type="button"
        disabled={pending}
        aria-label={`Delete ${name}`}
        className="link min-h-11 disabled:opacity-55"
        onClick={() => {
          if (!confirm(`Delete "${name}"? This can't be undone.`)) return;
          start(async () => {
            const result = await deletePhoto(id);
            setError(result?.error);
          });
        }}
      >
        {pending ? "Deleting…" : "Delete"}
      </button>
      {error && (
        <span role="alert" className="text-torch-bright">
          {error}
        </span>
      )}
    </>
  );
}
