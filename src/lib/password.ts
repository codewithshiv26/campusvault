import bcrypt from "bcryptjs";

const ROUNDS = 12;

/**
 * A pre-computed bcrypt hash of a randomly generated secret.
 *
 * It is used to keep the cost of a failed password check constant when the
 * requested account does not exist, so response timing does not reveal which
 * email addresses are registered. The secret was discarded, so no password can
 * ever match it.
 */
export const DUMMY_PASSWORD_HASH =
  "$2a$12$UK7pIAO2SC99Pn/5M0V9BemCFVpqaKWyJnUhWsuDCwle9p.5J8.Xy";

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, ROUNDS);
}

export async function verifyPassword(
  password: string,
  passwordHash: string,
): Promise<boolean> {
  try {
    return await bcrypt.compare(password, passwordHash);
  } catch {
    return false;
  }
}
