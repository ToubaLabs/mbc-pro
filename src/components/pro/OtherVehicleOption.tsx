"use client";
// Espace Pro — choix « Autre véhicule » à l'étape 2 : l'établissement saisit librement le véhicule souhaité (prix sur demande).
import { Field } from "@/components/ui";
import { useI18n } from "@/i18n/context";

export default function OtherVehicleOption({ selected, value, error, onSelect, onChange }: {
  selected: boolean;
  value: string;
  error?: string;
  onSelect: () => void;
  onChange: (v: string) => void;
}) {
  const { t } = useI18n();
  const p = t.pro;
  return (
    <div className={`vehicle-option other-vehicle ${selected ? "is-selected" : ""}`}>
      <button type="button" className="other-vehicle__head" aria-pressed={selected} onClick={onSelect}>
        <span className="stack" style={{ gap: 4 }}>
          <span className="vehicle-option__name">{p.otherTitle}</span>
          <span className="caption muted">{p.otherHint}</span>
        </span>
        <span className="price">{t.step2.priceOnRequest}</span>
      </button>
      {selected && (
        <Field label={p.otherLabel} error={error}>
          <input value={value} maxLength={80} autoComplete="off" autoFocus placeholder={p.otherPlaceholder} onChange={(e) => onChange(e.target.value)} />
        </Field>
      )}
    </div>
  );
}
