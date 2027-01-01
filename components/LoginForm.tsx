"use client";

import { startTransition, useActionState } from "react";
import { login } from "@/app/actions";

export default function LoginForm() {
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <form
      // onSubmit rather than the action prop, so the name isn't cleared after a wrong password.
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="mt-8 space-y-5"
    >
      <div>
        <label htmlFor="name" className="mb-1 block font-medium">
          Name
        </label>
        <input id="name" name="name" autoComplete="username" autoCapitalize="words" required className="input" />
      </div>
      <div>
        <label htmlFor="password" className="mb-1 block font-medium">
          Password
        </label>
        <input id="password" name="password" type="password" autoComplete="current-password" required className="input" />
      </div>
      <p role="alert" className="text-torch-bright empty:hidden">
        {state?.error}
      </p>
      <button type="submit" disabled={pending} className="btn btn-primary w-full">
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
