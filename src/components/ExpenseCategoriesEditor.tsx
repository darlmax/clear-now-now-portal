"use client";
import { useState, useTransition } from "react";
import { saveExpenseCategoriesAction } from "@/app/actions/pnl";
import { Status } from "@/components/AdminControls";
import { groupCategories, suggestedList } from "@/lib/expense-categories";

type R = { error?: string; ok?: string } | undefined;

/** Edit the expense categories staff pick from. "# Heading" lines group them. */
export function ExpenseCategoriesEditor({ value }: { value: string[] }) {
  const [text, setText] = useState(value.join("\n"));
  const [msg, setMsg] = useState<R>();
  const [pending, start] = useTransition();
  const groups = groupCategories(text.split("\n"));
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-ink-2">
        One category per line. A line starting with <b>#</b> is a group heading, for example <code># Admin and office supplies</code>. Old entries keep their category if you rename
        or remove one here.
      </p>
      <textarea className="input min-h-72 font-mono text-xs" value={text} onChange={(e) => setText(e.target.value)} aria-label="Expense categories" />
      <p className="text-xs text-ink-2">
        {groups.reduce((a, g) => a + g.items.length, 0)} categories in {groups.length} groups
      </p>
      <Status s={msg} />
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-primary !py-2" disabled={pending} onClick={() => start(async () => setMsg(await saveExpenseCategoriesAction(text.split("\n"))))}>
          {pending ? "Saving…" : "Save categories"}
        </button>
        <button type="button" className="btn-ghost !py-2 text-sm" onClick={() => setText(suggestedList().join("\n"))}>
          Use the suggested list
        </button>
      </div>
    </div>
  );
}
