import "./Toggle.css";

interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
  id?: string;
}

export function Toggle({ checked, onChange, label, description, id }: ToggleProps) {
  const toggleId = id ?? `toggle-${label.replace(/\s+/g, "-").toLowerCase()}`;
  return (
    <div className="toggle">
      <div className="toggle__text">
        <label className="toggle__label" htmlFor={toggleId}>
          {label}
        </label>
        {description && <span className="toggle__desc">{description}</span>}
      </div>
      <button
        type="button"
        id={toggleId}
        role="switch"
        aria-checked={checked}
        className={`toggle__switch${checked ? " toggle__switch--on" : ""}`}
        onClick={() => onChange(!checked)}
      >
        <span className="toggle__knob" />
      </button>
    </div>
  );
}
