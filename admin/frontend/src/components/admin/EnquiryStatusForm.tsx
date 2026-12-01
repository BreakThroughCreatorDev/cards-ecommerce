"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { adminApi } from "@/lib/adminClient";
import { ConfirmDelete, useToast } from "./ui";

type Status = "new" | "in_progress" | "quoted" | "closed";

export function EnquiryStatusForm({ id, status, adminNotes, quotedAmount }: { id: string; status: Status; adminNotes: string; quotedAmount: number | null }) {
  const router = useRouter();
  const toast = useToast();
  const [s, setS] = useState<Status>(status);
  const [notes, setNotes] = useState(adminNotes);
  const [amount, setAmount] = useState(quotedAmount?.toString() ?? "");
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    try {
      await adminApi(`/api/admin/enquiries/${id}`, "PATCH", { status: s, adminNotes: notes, quotedAmount: amount === "" ? null : Number(amount) });
      toast("success", "Enquiry updated");
      router.refresh();
    } catch (e) { toast("error", (e as Error).message); } finally { setBusy(false); }
  }

  return (
    <section className="admin-card space-y-4">
      <h2 className="font-semibold">Status & notes</h2>
      <div>
        <label className="admin-label">Status</label>
        <select className="admin-input" value={s} onChange={(e) => setS(e.target.value as Status)}>
          <option value="new">New</option><option value="in_progress">In progress</option><option value="quoted">Quoted</option><option value="closed">Closed</option>
        </select>
      </div>
      <div>
        <label className="admin-label">Quoted amount</label>
        <input type="number" step="0.01" min="0" className="admin-input" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Optional" />
      </div>
      <div>
        <label className="admin-label">Internal notes</label>
        <textarea rows={5} className="admin-input" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
      <div className="flex items-center justify-between">
        <ConfirmDelete label="Delete enquiry" onConfirm={async () => { try { await adminApi(`/api/admin/enquiries/${id}`, "DELETE"); toast("success", "Deleted"); router.replace("/admin/enquiries"); router.refresh(); } catch (e) { toast("error", (e as Error).message); } }} />
        <button onClick={save} disabled={busy} className="btn-navy !py-2">{busy ? "Saving…" : "Save"}</button>
      </div>
    </section>
  );
}
