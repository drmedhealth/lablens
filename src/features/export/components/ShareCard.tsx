"use client";

import { Lock } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { TextField } from "@/components/ui/Field";
import { buildBackup } from "@/lib/backup/backup";
import type { LabReport } from "@/lib/domain/schemas";
import { ENCRYPTED_EXTENSION, encryptText, passwordProblem } from "@/lib/share/encryptedFile";
import { downloadText } from "@/lib/utils/format";

/** Exports the report as a password-protected `.lablens` file. */
export function ShareCard({ report }: { report: LabReport }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const problem = password || confirm ? passwordProblem(password, confirm) : null;

  const share = async () => {
    if (passwordProblem(password, confirm)) return;
    setBusy(true);
    try {
      // Same format as a backup (one report, no settings), so import works the same way.
      const shared = { ...report, source: "upload" as const };
      const file = await encryptText(JSON.stringify(buildBackup([shared], null)), password);
      downloadText(`lablens-report-${report.date}${ENCRYPTED_EXTENSION}`, file, "application/json");
      setPassword("");
      setConfirm("");
      toast.success("Encrypted file downloaded", {
        description: "Share the password separately, for example by phone or in person.",
      });
    } catch (error) {
      toast.error("Couldn't create the file", {
        description: error instanceof Error ? error.message : undefined,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="h-fit p-5">
      <CardHeader
        icon={<Lock className="size-5" />}
        title="Share with your doctor"
        description="A password-protected .lablens file (AES-GCM encryption, made on this device)."
      />
      <form
        className="mt-5 space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          void share();
        }}
      >
        <TextField
          label="Password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <TextField
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          error={confirm ? problem : null}
        />
        <Button
          type="submit"
          loading={busy}
          disabled={Boolean(passwordProblem(password, confirm))}
          leftIcon={<Lock aria-hidden className="size-4" />}
        >
          Download encrypted file
        </Button>
        <p className="text-xs text-fg-muted">
          Your doctor opens it at lablens.org under Settings &gt; Your data &gt; Import, with the
          password you give them separately. Forgotten passwords can&apos;t be recovered. The
          printable PDF summary is still available above.
        </p>
      </form>
    </Card>
  );
}
