import {
  auth,
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
} from "../firebase/config.js";

/**
 * Change the signed-in user's password.
 * Requires the current password to prove identity (re-authentication),
 * then updates the password. Firebase rules may also require a recent
 * sign-in — the reauth step below satisfies that.
 *
 * Throws Firebase error codes like:
 *   auth/wrong-password, auth/weak-password, auth/too-many-requests,
 *   auth/requires-recent-login, auth/invalid-credential
 */
export async function changePassword(currentPassword, newPassword) {
  const user = auth.currentUser;
  if (!user) throw new Error("NOT_SIGNED_IN");
  if (!user.email) throw new Error("NO_EMAIL");
  if (!newPassword || newPassword.length < 6) {
    throw new Error("WEAK_PASSWORD");
  }

  const cred = EmailAuthProvider.credential(user.email, currentPassword);
  await reauthenticateWithCredential(user, cred);
  await updatePassword(user, newPassword);
}