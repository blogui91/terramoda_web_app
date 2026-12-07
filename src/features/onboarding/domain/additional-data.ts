// Datos que se piden después de la captura de identidad.
//
// ATENCIÓN: estos campos son una SUPOSICIÓN de la prueba de concepto (CURP, RFC,
// tipo de sangre, dirección). Si el negocio define otros, se cambian aquí, en el
// schema del formulario, en el formulario y en `toCompletePayload` (mapper de Core).

export const BLOOD_TYPES = [
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-",
] as const;

export type BloodType = (typeof BLOOD_TYPES)[number];

export interface Address {
  readonly street: string;
  readonly exteriorNumber: string;
  readonly interiorNumber: string | null;
  readonly neighborhood: string;
  readonly postalCode: string;
  readonly municipality: string;
  readonly state: string;
}

export interface AdditionalData {
  readonly email: string;
  readonly rfc: string;
  readonly curp: string;
  readonly bloodType: BloodType;
  readonly address: Address;
}

export interface CompleteOnboardingInput {
  readonly data: AdditionalData;
  readonly password: string;
}

export type OnboardingField =
  | "email"
  | "rfc"
  | "curp"
  | "bloodType"
  | "street"
  | "exteriorNumber"
  | "interiorNumber"
  | "neighborhood"
  | "postalCode"
  | "municipality"
  | "state"
  | "password";
