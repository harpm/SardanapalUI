/**
 * Names of the account and OTP client methods, without the `$` prefix. The
 * account verbs shared with the CRUD client (`getEditable`, `edit`, `delete`)
 * stay on the core `ClientOperation`.
 */
export enum IdentityOperation {
  Register = 'register',
  ChangePassword = 'changePassword',
  ChangeUserPassword = 'changeUserPassword',
  RequestLoginOtp = 'requestLoginOtp',
  LoginWithOtp = 'loginWithOtp',
  RequestRegisterOtp = 'requestRegisterOtp',
  RegisterWithOtp = 'registerWithOtp',
  RequestResetPassword = 'requestResetPassword',
  ResetPassword = 'resetPassword',
}
