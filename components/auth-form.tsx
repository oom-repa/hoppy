"use client";

import Link from "next/link";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { DEMO_ACCOUNTS, DEMO_PASSWORD_INPUT } from "@/lib/demo-account";

export function AuthForm({ mode }: { mode: "sign-in" | "sign-up" }) {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  // onSubmit místo `action`: React po akci formulář vyprázdní a po špatném hesle by zmizel i e-mail.
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await send(String(form.get("email")), String(form.get("password")), String(form.get("name")));
  }

  async function send(email: string, password: string, name = "") {
    setPending(true);
    setError("");
    try {
      // @neon/auth při chybě (např. špatné heslo) výjimku vyhazuje, jindy ji vrací v `error`.
      const { error } =
        mode === "sign-up"
          ? await authClient.signUp.email({ email, password, name })
          : await authClient.signIn.email({ email, password });
      if (error) throw error;
      window.location.replace("/");
    } catch (e) {
      const message = (e as { message?: string } | null)?.message ?? "";
      setError(message === "Invalid email or password" ? "Špatný e-mail nebo heslo" : message || "Nepovedlo se");
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="mx-auto mt-16 flex max-w-sm flex-col gap-3 px-4">
      <h1 className="text-2xl font-bold">{mode === "sign-up" ? "Registrace" : "Přihlášení"}</h1>
      {mode === "sign-up" && <input name="name" placeholder="Jméno" required className="input" />}
      <input
        name="email"
        type={mode === "sign-up" ? "email" : "text"}
        inputMode="email"
        autoComplete="username"
        placeholder={mode === "sign-in" ? "E-mail nebo demo jméno" : "E-mail"}
        required
        className="input"
      />
      <input name="password" type="password" placeholder="Heslo (aspoň 8 znaků)" minLength={mode === "sign-up" ? 8 : undefined} required className="input" />
      {error && <p className="text-red-600">{error}</p>}
      <button disabled={pending} className="btn-primary">
        {mode === "sign-up" ? "Zaregistrovat" : "Přihlásit"}
      </button>
      {mode === "sign-in" && (
        <div className="mt-4 space-y-2 border-t border-stone-200 pt-4">
          <p className="text-sm font-semibold">Vyzkoušet bez registrace</p>
          <p className="text-xs text-stone-500">
            Nebo se přihlaste ručně: jméno {DEMO_ACCOUNTS.map((a) => a.login).join(", ")}, heslo {DEMO_PASSWORD_INPUT}.
          </p>
          {DEMO_ACCOUNTS.map((account) => (
            <button
              key={account.login}
              type="button"
              disabled={pending}
              onClick={() => send(account.login, DEMO_PASSWORD_INPUT)}
              className="btn w-full text-left"
            >
              <span className="block font-medium">
                Vyzkoušet jako {account.label} <span className="font-normal text-stone-500">– {account.login}</span>
              </span>
              <span className="block text-xs text-stone-500">{account.description}</span>
            </button>
          ))}
          <Link href="/o-demu" className="block text-sm text-teal-800">
            Co demo umí a jak ho předvést →
          </Link>
        </div>
      )}
      {mode === "sign-up" ? (
        <Link href="/auth/sign-in" className="text-sm text-slate-500">
          Už mám účet
        </Link>
      ) : (
        <Link href="/auth/sign-up" className="text-sm text-slate-500">
          Nemám účet – registrace
        </Link>
      )}
    </form>
  );
}
