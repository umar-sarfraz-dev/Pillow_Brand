import { useId, type InputHTMLAttributes } from "react";

export interface InputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "id"> {
  label: string;
  id?: string;
  helperText?: string;
  error?: string;
}

export function Input({
  label,
  id,
  helperText,
  error,
  className,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  ...props
}: InputProps) {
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
  const inputClasses = ["pillow-field__control", className]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="pillow-field">
      <label className="pillow-field__label" htmlFor={inputId}>
        {label}
      </label>
      <input
        {...props}
        id={inputId}
        className={inputClasses}
        aria-invalid={error ? true : ariaInvalid}
        aria-describedby={describedBy || undefined}
      />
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
