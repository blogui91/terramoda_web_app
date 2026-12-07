"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import type { ComponentProps } from "react";
import { useForm } from "react-hook-form";
import {
  useCompleteOnboarding,
  useRefreshSession,
} from "../hooks/use-onboarding";
import {
  type AdditionalDataInput,
  type AdditionalDataValues,
  additionalDataSchema,
  BLOOD_TYPES,
} from "../schemas/additional-data.schema";
import {
  ApiError,
  formFieldsFromProblem,
  type VerificationStatus,
} from "../services/onboarding.service";

const PERSONAL_FIELDS = [
  {
    name: "email",
    label: "Correo electrónico",
    type: "email",
    autoComplete: "email",
  },
  { name: "rfc", label: "RFC", autoComplete: "off" },
  { name: "curp", label: "CURP", autoComplete: "off" },
] as const;

const ADDRESS_FIELDS = [
  { name: "street", label: "Calle", autoComplete: "address-line1" },
  { name: "exteriorNumber", label: "Número exterior" },
  { name: "interiorNumber", label: "Número interior (opcional)" },
  { name: "neighborhood", label: "Colonia" },
  { name: "postalCode", label: "Código postal", autoComplete: "postal-code" },
  { name: "municipality", label: "Municipio" },
  { name: "state", label: "Estado" },
] as const;

const NOTICES: Partial<Record<VerificationStatus, string>> = {
  temporary_error:
    "Tu verificación de identidad no pudo completarse por un problema temporal. Puedes terminar tu registro.",
  manual_review:
    "Tu verificación de identidad está en revisión. Puedes terminar tu registro mientras tanto.",
};

interface Props {
  token: string;
  fullName: string | null;
  verificationStatus: VerificationStatus;
}

export function AdditionalDataForm({
  token,
  fullName,
  verificationStatus,
}: Props) {
  const router = useRouter();
  const complete = useCompleteOnboarding(token);
  const refreshSession = useRefreshSession(token);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<AdditionalDataInput, unknown, AdditionalDataValues>({
    resolver: zodResolver(additionalDataSchema),
    defaultValues: { bloodType: undefined, interiorNumber: "" },
  });

  function onSubmit(values: AdditionalDataValues) {
    complete.mutate(values, {
      onSuccess: () => router.replace("/login?notice=onboarding-completed"),
      onError: (error) => {
        if (!(error instanceof ApiError)) {
          return setError("root", {
            message: "Servicio no disponible. Intenta de nuevo.",
          });
        }

        const { status, problem } = error;
        const fields = formFieldsFromProblem(problem);

        if (status === 400 && problem.source === "ecomoda-auth") {
          return setError("password", {
            message: "Esta contraseña no fue aceptada. Prueba con otra.",
          });
        }
        if (fields.length > 0) {
          const message =
            status === 409
              ? "Ya existe un registro con este dato."
              : "Revisa este dato.";

          for (const field of fields) setError(field, { message });

          return;
        }
        if (
          status === 404 ||
          status === 410 ||
          problem.next_step === "capture"
        ) {
          return refreshSession(); // el flujo muestra el error o regresa a la captura
        }
        if (status === 409) {
          return setError("root", {
            message: "Ya existe una cuenta con estos datos.",
          });
        }

        setError("root", {
          message: "Servicio no disponible. Intenta de nuevo.",
        });
      },
    });
  }

  const notice = NOTICES[verificationStatus];

  return (
    <main className="mx-auto max-w-lg space-y-6 p-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold">
          {fullName ? `Hola, ${fullName}` : "Completa tu registro"}
        </h1>
        <p>Necesitamos algunos datos para crear tu cuenta.</p>
        {notice && <output className="block">{notice}</output>}
      </header>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {PERSONAL_FIELDS.map(({ name, label, ...rest }) => (
          <TextField
            key={name}
            label={label}
            error={errors[name]?.message}
            {...rest}
            {...register(name)}
          />
        ))}

        <div className="space-y-1">
          <label htmlFor="bloodType" className="block text-sm font-medium">
            Tipo de sangre
          </label>
          <select
            id="bloodType"
            className="w-full rounded-md border p-2"
            {...register("bloodType")}
          >
            <option value="">Selecciona…</option>
            {BLOOD_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
          <FieldError message={errors.bloodType?.message} />
        </div>

        <fieldset className="space-y-4">
          <legend className="font-medium">Domicilio</legend>
          {ADDRESS_FIELDS.map(({ name, label, ...rest }) => (
            <TextField
              key={name}
              label={label}
              error={errors[name]?.message}
              {...rest}
              {...register(name)}
            />
          ))}
        </fieldset>

        <TextField
          label="Contraseña"
          type="password"
          autoComplete="new-password"
          error={errors.password?.message}
          {...register("password")}
        />
        <TextField
          label="Confirma tu contraseña"
          type="password"
          autoComplete="new-password"
          error={errors.confirmPassword?.message}
          {...register("confirmPassword")}
        />

        {errors.root && <p role="alert">{errors.root.message}</p>}

        <button
          type="submit"
          disabled={complete.isPending}
          className="rounded-md bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
        >
          {complete.isPending ? "Creando tu cuenta…" : "Crear mi cuenta"}
        </button>
      </form>
    </main>
  );
}

function TextField({
  label,
  error,
  name,
  ...input
}: { label: string; error?: string } & ComponentProps<"input">) {
  return (
    <div className="space-y-1">
      <label htmlFor={name} className="block text-sm font-medium">
        {label}
      </label>
      <input
        id={name}
        name={name}
        className="w-full rounded-md border p-2"
        {...input}
      />
      <FieldError message={error} />
    </div>
  );
}

function FieldError({ message }: { message?: string }) {
  return message ? (
    <p role="alert" className="text-sm text-red-700">
      {message}
    </p>
  ) : null;
}
