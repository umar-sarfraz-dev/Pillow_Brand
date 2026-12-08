import { useId, type TextareaHTMLAttributes } from "react";

export interface TextareaProps
  extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "id"> {
  label: string;
  id?: string;
  helperText?: string;
  error?: string;
}

export function Textarea({
  label,
  id,
  helperText,
  error,
  className,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  ...props
}: TextareaProps) {
  const generatedId = useId();
  const textareaId = id ?? generatedId;
  const helperId = `${textareaId}-helper`;
  const errorId = `${textareaId}-error`;
  const describedBy = [
    helperText ? helperId : undefined,
    error ? errorId : undefined,
    ariaDescribedBy,
  ]
    .filter(Boolean)
    .join(" ");
  const textareaClasses = [
    "pillow-field__control",
    "pillow-textarea",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="pillow-field">
      <label className="pillow-field__label" htmlFor={textareaId}>
        {label}
      </label>
      <textarea
        {...props}
        id={textareaId}
        className={textareaClasses}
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
