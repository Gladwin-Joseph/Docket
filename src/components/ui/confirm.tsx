"use client";
import * as React from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "./dialog";
import { Button } from "./button";
import { Input, Label } from "./input";

interface ConfirmOptions {
  title: string;
  description?: React.ReactNode;
  confirmLabel: string;
  danger?: boolean;
  /** If set, the person must type this word (e.g. DELETE) before confirming. */
  confirmText?: string;
}

const Ctx = React.createContext<(o: ConfirmOptions) => Promise<boolean>>(async () => false);

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<(ConfirmOptions & { resolve: (v: boolean) => void }) | null>(null);
  const confirm = React.useCallback((o: ConfirmOptions) => new Promise<boolean>((resolve) => setState({ ...o, resolve })), []);
  const close = (v: boolean) => {
    state?.resolve(v);
    setState(null);
  };
  return (
    <Ctx.Provider value={confirm}>
      {children}
      <Dialog open={!!state} onOpenChange={(o) => !o && close(false)}>
        <DialogContent className="max-w-md" hideClose>
          {state && <ConfirmBody options={state} onClose={close} />}
        </DialogContent>
      </Dialog>
    </Ctx.Provider>
  );
}

/** Mounts fresh for every question, so the typed word always starts empty. */
function ConfirmBody({ options, onClose }: { options: ConfirmOptions; onClose: (v: boolean) => void }) {
  const [typed, setTyped] = React.useState("");
  const word = options.confirmText;
  const ready = !word || typed.trim().toUpperCase() === word.toUpperCase();

  return (
    <>
      <DialogTitle>{options.title}</DialogTitle>
      {options.description && <DialogDescription>{options.description}</DialogDescription>}
      {word && (
        <div className="mt-4 space-y-1.5">
          <Label htmlFor="confirm-word">
            Type <span className="font-semibold text-ink">{word}</span> to confirm
          </Label>
          <Input
            id="confirm-word"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && ready) onClose(true);
            }}
            autoComplete="off"
            autoFocus
          />
        </div>
      )}
      <DialogFooter>
        <Button variant="ghost" onClick={() => onClose(false)}>
          Cancel
        </Button>
        <Button variant={options.danger ? "danger" : "primary"} onClick={() => onClose(true)} disabled={!ready} autoFocus={!word}>
          {options.confirmLabel}
        </Button>
      </DialogFooter>
    </>
  );
}

export const useConfirm = () => React.useContext(Ctx);
