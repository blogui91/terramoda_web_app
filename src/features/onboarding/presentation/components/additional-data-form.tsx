"use client";

import { useActionState } from "react";
import { BLOOD_TYPES } from "../../domain/additional-data";
import {
  type CompleteOnboardingActionResult,
  completeOnboardingAction,
  type FieldErrors,
  type FormFieldName,
  type FormValues,
} from "../actions/complete-onboarding.action";

type TextFieldName = Exclude<keyof FormValues, "bloodType">;

interface TextField {
  readonly name: TextFieldName;
  readonly label: string;
  readonly type?: string;
  readonly autoComplete: string;
  readonly maxLength: number;
  readonly required?: boolean;
}

// Si cambian los datos adicionales: este arreglo, el schema, el dominio y el mapper de Core.
const PERSONAL_FIELDS: readonly TextField[] = [
  {
    name: "email",
    label: "Correo electrónico",
    type: "email",
    autoComplete: "email",
    maxLength: 254,
  },
  { name: "rfc", label: "RFC", autoComplete: "off", maxLength: 13 },
  { name: "curp", label: "CURP", autoComplete: "off", maxLength: 18 },
];

const ADDRESS_FIELDS: readonly TextField[] = [
  {
    name: "street",
    label: "Calle",
    autoComplete: "address-line1",
    maxLength: 120,
  },
  {
    name: "exteriorNumber",
    label: "Número exterior",
    autoComplete: "off",
    maxLength: 20,
  },
  {
    name: "interiorNumber",
    label: "Número interior (opcional)",
    autoComplete: "off",
    maxLength: 20,
    required: false,
  },
  {
    name: "neighborhood",
    label: "Colonia",
    autoComplete: "address-line2",
    maxLength: 80,
  },
  {
    name: "postalCode",
    label: "Código postal",
    autoComplete: "postal-code",
    maxLength: 5,
  },
  {
    name: "municipality",
    label: "Municipio",
    autoComplete: "address-level2",
    maxLength: 80,
  },
  {
    name: "state",
    label: "Estado",
    autoComplete: "address-level1",
    maxLength: 60,
  },
];

function messageFor(result: CompleteOnboardingActionResult | null) {
  switch (result?.kind) {
    case "password-rejected":
      return "La contraseña no cumple los requisitos de seguridad.";
    case "already-registered":
      return "Ya existe una cuenta con estos datos. Contacta a soporte.";
    case "unavailable":
      return "El servicio no está disponible. Inténtalo de nuevo.";
    default:
      return null;
  }
}

function FieldErrorList({ id, errors }: { id: string; errors?: string[] }) {
  if (!errors?.length) return null;

  return (
    <ul id={id} className="text-sm text-red-600">
      {errors.map((error) => (
        <li key={error}>{error}</li>
      ))}
    </ul>
  );
}

function Field({
  name,
  label,
  errors,
  children,
}: {
  name: FormFieldName;
  label: string;
  errors?: string[];
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1">
      <label htmlFor={name} className="text-sm font-medium">
        {label}
      </label>
      {children}
      <FieldErrorList id={`${name}-error`} errors={errors} />
    </div>
  );
}

export function AdditionalDataForm({
  fullName,
  verificationNotice,
}: {
  fullName: string | null;
  verificationNotice: string | null;
}) {
  const [result, formAction, isPending] = useActionState(
    completeOnboardingAction,
    null,
  );

  const fieldErrors: FieldErrors =
    result?.kind === "invalid-input" ? result.fieldErrors : {};
  const values = result?.values ?? {};
  const message = messageFor(result);

  const input = (field: TextField) => (
    <Field
      key={field.name}
      name={field.name}
      label={field.label}
      errors={fieldErrors[field.name]}
    >
      <input
        id={field.name}
        name={field.name}
        type={field.type ?? "text"}
        autoComplete={field.autoComplete}
        maxLength={field.maxLength}
        required={field.required ?? true}
        defaultValue={values[field.name] ?? ""}
        aria-invalid={Boolean(fieldErrors[field.name])}
        aria-describedby={
          fieldErrors[field.name] ? `${field.name}-error` : undefined
        }
        className="w-full rounded-md border px-3 py-2"
      />
    </Field>
  );

  return (
    <form action={formAction} className="mx-auto max-w-lg space-y-4 p-6">
      <h1 className="text-2xl font-semibold">
        {fullName ? `Hola, ${fullName}` : "Termina tu registro"}
      </h1>
      <p className="text-sm text-zinc-600">
        Falta un último paso: completa tus datos y elige una contraseña para
        entrar.
      </p>

      {verificationNotice && (
        <output className="block rounded-md bg-amber-100 p-3 text-sm">
          {verificationNotice}
        </output>
      )}

      <fieldset className="space-y-4">
        <legend className="text-lg font-medium">Datos personales</legend>
        {PERSONAL_FIELDS.map(input)}

        <Field
          name="bloodType"
          label="Tipo de sangre"
          errors={fieldErrors.bloodType}
        >
          <select
            key={values.bloodType ?? ""}
            id="bloodType"
            name="bloodType"
            required
            defaultValue={values.bloodType ?? ""}
            aria-invalid={Boolean(fieldErrors.bloodType)}
            className="w-full rounded-md border px-3 py-2"
          >
            <option value="" disabled>
              Selecciona
            </option>
            {BLOOD_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </Field>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="text-lg font-medium">Domicilio</legend>
        {ADDRESS_FIELDS.map(input)}
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="text-lg font-medium">Contraseña</legend>
        <p className="text-sm text-zinc-600">
          Mínimo 12 caracteres, con mayúscula, minúscula, número y símbolo.
        </p>

        <Field name="password" label="Contraseña" errors={fieldErrors.password}>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            maxLength={256}
            required
            aria-invalid={Boolean(fieldErrors.password)}
            aria-describedby={
              fieldErrors.password ? "password-error" : undefined
            }
            className="w-full rounded-md border px-3 py-2"
          />
        </Field>

        <Field
          name="confirmPassword"
          label="Confirma la contraseña"
          errors={fieldErrors.confirmPassword}
        >
          <input
            id="confirmPassword"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            maxLength={256}
            required
            aria-invalid={Boolean(fieldErrors.confirmPassword)}
            aria-describedby={
              fieldErrors.confirmPassword ? "confirmPassword-error" : undefined
            }
            className="w-full rounded-md border px-3 py-2"
          />
        </Field>
      </fieldset>

      {message && (
        <p role="alert" className="text-sm">
          {message}
        </p>
      )}

      <button
        type="submit"
        disabled={isPending}
        className="rounded-md bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
      >
        {isPending ? "Creando tu cuenta..." : "Crear mi cuenta"}
      </button>
    </form>
  );
}
