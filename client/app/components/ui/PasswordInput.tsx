import { useId, useState, type InputHTMLAttributes } from "react";

export interface PasswordInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "type"> {
  label: string;
  id?: string;
  helperText?: string;
  error?: string;
}

export function PasswordInput({
  label,
  id,
  helperText,
  error,
  className,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  ...props
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const helperId = `${inputId}-helper`;
  const errorId = `${inputId}-error`;
  const describedBy = [
    helperText ? helperId : undefined,
    error ? errorId : undefined,
    ariaDescribedBy,
  ]
    .filter(Boolean)
    .join(" ");
  const inputClasses = [
    "pillow-field__control",
    "pillow-password-field__input",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="pillow-field">
      <label className="pillow-field__label" htmlFor={inputId}>
        {label}
      </label>
      <div className="pillow-password-field">
        <input
          {...props}
          id={inputId}
          type={visible ? "text" : "password"}
          className={inputClasses}
          aria-invalid={error ? true : ariaInvalid}
          aria-describedby={describedBy || undefined}
        />
        <button
          type="button"
          className="pillow-password-field__toggle"
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          onClick={() => setVisible((prev) => !prev)}
        >
          {visible ? "Hide" : "Show"}
        </button>
      </div>
      {helperText && (
        <p className="pillow-field__message" id={helperId}>
          {helperText}
        </p>
      )}
      {error && (
        <p
          className="pillow-field__message pillow-field__error"
          id={errorId}
          aria-live="polite"
        >
          {error}
        </p>
      )}
    </div>
  );
}
