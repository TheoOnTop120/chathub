import { useEffect, useId, useRef } from "react";

interface UseDialogA11yOptions {
  open: boolean;
  /** Appelé sur Échap (et sur tout retour au déclencheur). */
  onClose: () => void;
}

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  'input:not([disabled]):not([type="hidden"])',
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(", ");

/**
 * Accessibilité commune aux dialogues (focus initial, piège de focus, Échap,
 * restauration du focus et identifiants uniques pour les libellés ARIA).
 */
export function useDialogA11y({ open, onClose }: UseDialogA11yOptions) {
  const uid = useId();
  const titleId = `${uid}-title`;
  const descriptionId = `${uid}-description`;
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);

  // On garde le dernier callback sans faire dépendre le piège de focus d'une
  // fonction recreated à chaque rendu (ce qui repositionnerait le focus).
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;

    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = dialogRef.current;

    const focusables = () =>
      Array.from(dialog?.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR) ?? []).filter(
        (el) => el.getClientRects().length > 0,
      );

    // Focus initial : le premier élément interactif, ou le dialogue lui-même.
    const initial = focusables()[0] ?? dialog;
    initial?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab") return;

      const items = focusables();
      const active = document.activeElement;
      if (!dialog?.contains(active)) {
        event.preventDefault();
        items[0]?.focus();
        return;
      }
      if (items.length === 0) {
        event.preventDefault();
        dialog?.focus();
        return;
      }

      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown, true);
    return () => {
      document.removeEventListener("keydown", handleKeyDown, true);
      trigger?.focus();
    };
  }, [open]);

  return { dialogRef, titleId, descriptionId };
}
