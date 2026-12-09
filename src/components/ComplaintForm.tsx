"use client";
import { raiseComplaintAction } from "@/app/actions/complaints";
import { ActionForm } from "@/components/AdminControls";

const CATS = ["Delay", "Charges or billing", "Damage or loss", "Documents", "Staff conduct", "Refund", "Other"];

export function ComplaintForm({ files, file, name, email, phone }: { files: string[]; file: string; name: string; email: string; phone: string }) {
  return (
    <div className="not-prose card my-4 p-5">
      <ActionForm action={raiseComplaintAction} submit="Send my complaint" btn="btn-primary">
        <div className="grid gap-2 sm:grid-cols-3">
          <input name="name" defaultValue={name} className="input" placeholder="Your name" />
          <input name="email" defaultValue={email} className="input" placeholder="Email" />
          <input name="phone" defaultValue={phone} className="input" placeholder="Phone" />
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <select name="category" className="input" defaultValue="Delay">
            {CATS.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          {files.length ? (
            <select name="file_ref" className="input" defaultValue={file}>
              <option value="">Not about a particular file</option>
              {files.map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
          ) : (
            <input name="file_ref" defaultValue={file} className="input" placeholder="File reference, if you have one" />
          )}
        </div>
        <input name="subject" className="input" placeholder="Subject" />
        <textarea name="text" rows={4} className="input" placeholder="What happened, and what you would like us to do" />
      </ActionForm>
    </div>
  );
}
