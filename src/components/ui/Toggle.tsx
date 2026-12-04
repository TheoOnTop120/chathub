import { useId } from "react";
import "./Toggle.css";

interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
  id?: string;
}

export function Toggle({ checked, onChange, label, description, id }: ToggleProps) {
  const generatedId = useId();
  const toggleId = id ?? generatedId;
  const descriptionId = `${generatedId}-description`;

  return (
    <div className="toggle">
      <div className="toggle__text">
        <label className="toggle__label" htmlFor={toggleId}>
          {label}
        </label>
        {description && (
          <span id={descriptionId} className="toggle__desc">
            {description}
          </span>
        )}
      </div>
      <button
        type="button"
        id={toggleId}
        role="switch"
        aria-checked={checked}
        aria-describedby={description ? descriptionId : undefined}
        className={`toggle__switch${checked ? " toggle__switch--on" : ""}`}
        onClick={() => onChange(!checked)}
      >
        <span className="toggle__knob" />
      </button>
    </div>
  );
}
