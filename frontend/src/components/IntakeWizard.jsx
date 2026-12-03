import { useCallback, useEffect, useId, useRef, useState } from "react";

export function WizardStepHeading({
  steps,
  current,
  instructions,
  initialFocus = false,
}) {
  const ref = useRef(null);
  const previous = useRef(current);
  useEffect(() => {
    if (
      (initialFocus || previous.current !== current) &&
      ref.current?.getClientRects().length
    ) {
      ref.current.focus({ preventScroll: true });
      ref.current.scrollIntoView({ block: "nearest" });
    }
    previous.current = current;
  }, [current, initialFocus]);
  return (
    <div className="wizard-step-heading">
      <h3 ref={ref} tabIndex={-1}>
        Paso {current + 1} de {steps.length}: {steps[current]}
      </h3>
      <p>{instructions[current]}</p>
    </div>
  );
}

export function WizardFailure({ error }) {
  const ref = useRef(null);
  useEffect(() => {
    if (error) ref.current?.focus();
  }, [error]);
  if (!error) return null;
  return (
    <div className="wizard-error-summary" role="alert" tabIndex={-1} ref={ref}>
      <strong>No se pudo confirmar el envío</strong>
      <p>{error.message}</p>
      <p>
        Sus datos y soportes se conservan. Revise lo indicado y vuelva a
        intentarlo. Si no cambia la información, se reintentará el mismo envío.
      </p>
    </div>
  );
}

function validationMessage(control) {
  const validity = control.validity;
  if (validity.valueMissing) return "Complete este campo para continuar.";
  if (validity.typeMismatch && control.type === "email")
    return "Escriba un correo válido o deje el campo vacío si no dispone de él.";
  if (validity.typeMismatch && control.type === "url")
    return "Ingrese una dirección completa que comience con https://.";
  if (validity.patternMismatch || validity.tooShort)
    return control.title || "Revise el formato indicado para este campo.";
  if (validity.rangeUnderflow)
    return `Ingrese un valor igual o mayor que ${control.min}.`;
  if (validity.rangeOverflow)
    return `Ingrese un valor igual o menor que ${control.max}.`;
  return "Revise el valor de este campo.";
}

// Reflects only existing HTML constraints. Domain validation remains in the API.
export function IntakeForm({
  step,
  busy = false,
  children,
  onSubmit,
  onChangeCapture,
  ...props
}) {
  const [errors, setErrors] = useState([]);
  const errorRef = useRef(null);
  const controlsRef = useRef([]);
  const id = useId();
  const clearControl = useCallback(
    (control) => {
      control.removeAttribute("aria-invalid");
      const describedBy = (control.getAttribute("aria-describedby") || "")
        .split(" ")
        .filter((value) => value && !value.startsWith(`${id}-error-`));
      if (describedBy.length)
        control.setAttribute("aria-describedby", describedBy.join(" "));
      else control.removeAttribute("aria-describedby");
    },
    [id],
  );
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    controlsRef.current.forEach(clearControl);
    controlsRef.current = [];
    setErrors([]);
  }, [step, clearControl]);
  useEffect(() => {
    if (attempt) errorRef.current?.focus();
  }, [attempt]);
  return (
    <form
      {...props}
      aria-busy={busy}
      noValidate
      onChangeCapture={onChangeCapture}
      onInput={(event) => {
        const control = event.target;
        if (controlsRef.current.includes(control) && control.validity.valid) {
          clearControl(control);
          setErrors((current) =>
            current.filter((error) => error.control !== control),
          );
        }
      }}
      onSubmit={(event) => {
        const invalid = Array.from(event.currentTarget.elements).filter(
          (control) => control.willValidate && !control.validity.valid,
        );
        if (!invalid.length) {
          controlsRef.current.forEach(clearControl);
          setErrors([]);
          onSubmit(event);
          return;
        }
        event.preventDefault();
        controlsRef.current.forEach(clearControl);
        controlsRef.current = invalid;
        setAttempt((current) => current + 1);
        setErrors(
          invalid.map((control, index) => {
            const errorId = `${id}-error-${index}`;
            control.setAttribute("aria-invalid", "true");
            control.setAttribute(
              "aria-describedby",
              `${control.getAttribute("aria-describedby") || ""} ${errorId}`.trim(),
            );
            return {
              control,
              id: errorId,
              label:
                control.getAttribute("aria-label") ||
                control.labels?.[0]?.firstChild?.textContent.trim() ||
                "Campo",
              message: validationMessage(control),
            };
          }),
        );
      }}
    >
      {errors.length > 0 && (
        <div
          className="wizard-error-summary"
          role="alert"
          tabIndex={-1}
          ref={errorRef}
        >
          <strong>
            Revise {errors.length === 1 ? "este campo" : "estos campos"} antes
            de continuar
          </strong>
          <ul>
            {errors.map((error) => (
              <li key={error.id} id={error.id}>
                <button
                  type="button"
                  className="wizard-error-link"
                  onClick={() => {
                    let parent = error.control.parentElement;
                    while (parent) {
                      if (parent.tagName === "DETAILS") parent.open = true;
                      parent = parent.parentElement;
                    }
                    error.control.focus();
                  }}
                >
                  {error.label}: {error.message}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <fieldset className="wizard-controls" disabled={busy}>
        {children}
      </fieldset>
    </form>
  );
}
