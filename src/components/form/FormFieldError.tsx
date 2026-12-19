export default function FormFieldError({
  id,
  message,
  className = "text-xs text-[var(--app-danger)]",
}: {
  id: string;
  message?: string;
  className?: string;
}) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className={className}>
      {message}
    </p>
  );
}
