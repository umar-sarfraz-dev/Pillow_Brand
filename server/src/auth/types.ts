export type UserRole = "customer" | "admin" | "staff";

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface UserCredentials {
  email: string;
  password: string;
}

export interface RegistrationInput extends UserCredentials {
  name: string;
}
