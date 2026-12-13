import { useRef, type ReactNode } from 'react';

import { Dialog, DialogContent } from '@/components/arc/dialog/dialog';
import { Button } from '@/components/ui/button';

export type ConfirmDialogProps = {
  title: string;
  children: ReactNode;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
};

/**
 * One confirmation surface for every destructive action, so "remove" never
 * looks different from screen to screen. Rendered (mounted) only while a
 * confirmation is pending; Escape, an outside press and the close button all
 * route through onCancel.
 */
export function ConfirmDialog({
  title,
  children,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const opener = useRef<HTMLElement | null>(null);
  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!next) {
          onCancel();
        }
      }}
    >
      <DialogContent
        title={title}
        onOpenAutoFocus={() => {
          // This conditional dialog has no Radix trigger to restore focus to.
          opener.current =
            document.activeElement instanceof HTMLElement ? document.activeElement : null;
        }}
        onCloseAutoFocus={(event) => {
          if (opener.current?.isConnected) {
            event.preventDefault();
            opener.current.focus();
          }
        }}
      >
        <div className="space-y-3">
          <div className="text-xs text-muted-foreground">{children}</div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={onCancel}>
              {cancelLabel}
            </Button>
            <Button variant="danger" onClick={onConfirm}>
              {confirmLabel}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
