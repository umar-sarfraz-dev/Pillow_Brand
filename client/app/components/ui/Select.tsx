import { useId, type SelectHTMLAttributes } from "react";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps
  extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "id"> {
  label: string;
  options: readonly SelectOption[];
  id?: string;
  helperText?: string;
  error?: string;
  placeholder?: string;
}

export function Select({
  label,
  options,
  id,
  helperText,
  error,
  placeholder,
  className,
  required,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  ...props
}: SelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const helperId = `${selectId}-helper`;
  const errorId = `${selectId}-error`;
  const describedBy = [
    helperText ? helperId : undefined,
    error ? errorId : undefined,
    ariaDescribedBy,
  ]
    .filter(Boolean)
    .join(" ");
  const selectClasses = ["pillow-field__control", className]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="pillow-field">
      <label className="pillow-field__label" htmlFor={selectId}>
        {label}
      </label>
      <select
        {...props}
        id={selectId}
        className={selectClasses}
        required={required}
        aria-invalid={error ? true : ariaInvalid}
        aria-describedby={describedBy || undefined}
      >
        {placeholder && (
          <option value="" disabled={required}>
            {placeholder}
          </option>
        )}
        {options.map((option) => (
          <option
            key={option.value}
            value={option.value}
            disabled={option.disabled}
          >
            {option.label}
          </option>
        ))}
      </select>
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
