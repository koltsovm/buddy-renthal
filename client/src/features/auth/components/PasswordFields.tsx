import { useId, useRef, useState } from "react";

import { passwordMismatchMessage } from "./passwordMatch";

export default function PasswordFields({
  profile = false,
  onEdit,
  forceMismatch = false,
}: {
  profile?: boolean;
  onEdit?: () => void;
  forceMismatch?: boolean;
}) {
  const id = useId();
  const password = useRef<HTMLInputElement>(null);
  const confirmation = useRef<HTMLInputElement>(null);
  const confirmationEdited = useRef(false);
  const lastMismatch = useRef(false);
  const [mismatch, setMismatch] = useState(false);

  function checkMatch(isConfirmation: boolean) {
    onEdit?.();
    if (isConfirmation || forceMismatch) confirmationEdited.current = true;
    const nextMismatch =
      confirmationEdited.current &&
      password.current?.value !== confirmation.current?.value;
    if (lastMismatch.current !== nextMismatch) {
      lastMismatch.current = nextMismatch;
      setMismatch(nextMismatch);
    }
  }

  const invalid = mismatch || forceMismatch;
  return (
    <>
      <div className={profile ? "profile-password-field" : undefined}>
        <label
          htmlFor={`${id}-password`}
          className={profile ? undefined : "rl-field-label"}
        >
          {profile ? "Новый пароль" : "Пароль"}
        </label>
        <input
          ref={password}
          id={`${id}-password`}
          name={profile ? "value" : "password"}
          type="password"
          autoComplete="new-password"
          required
          placeholder={profile ? undefined : "••••••••••••••••"}
          className={profile ? undefined : "rl-field"}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? `${id}-mismatch` : undefined}
          onChange={() => checkMatch(false)}
        />
      </div>
      <div className={profile ? "profile-password-field" : undefined}>
        <label
          htmlFor={`${id}-confirmation`}
          className={profile ? undefined : "rl-field-label"}
        >
          {profile ? "Подтвердите новый пароль" : "Подтверждение пароля"}
        </label>
        <input
          ref={confirmation}
          id={`${id}-confirmation`}
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          required
          placeholder={profile ? undefined : "••••••••••••••••"}
          className={profile ? undefined : "rl-field"}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? `${id}-mismatch` : undefined}
          onChange={() => checkMatch(true)}
        />
        {invalid && (
          <p
            id={`${id}-mismatch`}
            role="alert"
            className={profile ? undefined : "rl-field-error"}
          >
            {passwordMismatchMessage}
          </p>
        )}
      </div>
    </>
  );
}
