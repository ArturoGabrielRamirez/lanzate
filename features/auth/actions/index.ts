/**
 * Auth actions index file
 *
 * Exports all Server Actions for the auth feature
 */

export { handleSignupAction } from "@/features/auth/actions/handle-signup.action";
export { handleLoginAction } from "@/features/auth/actions/handle-login.action";
export { handleLogoutAction } from "@/features/auth/actions/handle-logout.action";
export { handleStoreLogoutAction } from "@/features/auth/actions/handle-store-logout.action";
export { handleSwitchAccountLogoutAction } from "@/features/auth/actions/handle-switch-account-logout.action";
export { handleResetPasswordRequestAction } from "@/features/auth/actions/handle-reset-password-request.action";
export { handleResetPasswordAction } from "@/features/auth/actions/handle-reset-password.action";
export { handleGoogleLoginAction } from "@/features/auth/actions/handle-google-login.action";
export { handleFacebookLoginAction } from "@/features/auth/actions/handle-facebook-login.action";
export { getCurrentUserAction } from "@/features/auth/actions/get-current-user.action";
export { handleChangePasswordAction } from "@/features/auth/actions/handle-change-password.action";
export { handleSetupPasswordAction } from "@/features/auth/actions/handle-setup-password.action";
export { handleRequestEmailChangeAction } from "@/features/auth/actions/handle-request-email-change.action";
export { handleCheckEmailChangeStatusAction } from "@/features/auth/actions/handle-check-email-change-status.action";
export { handleCancelEmailChangeAction } from "@/features/auth/actions/handle-cancel-email-change.action";
export { handleEmailConfirmationAction } from "@/features/auth/actions/handle-email-confirmation.action";
export { handleResendEmailChangeAction } from "@/features/auth/actions/handle-resend-email-change.action";
export { sendOtpAction } from "@/features/auth/actions/send-otp.action";
export { verifyOtpAction } from "@/features/auth/actions/verify-otp.action";
export { unlinkIdentityAction } from "@/features/auth/actions/unlink-identity.action";
export { claimAnonymousOrdersAction } from "@/features/auth/actions/claim-anonymous-orders.action";
export { claimSelectedOrdersAction } from "@/features/auth/actions/claim-selected-orders.action";
export { dismissClaimPromptAction } from "@/features/auth/actions/dismiss-claim-prompt.action";
export { getGlobalBuyerOrdersAction } from "@/features/auth/actions/get-global-buyer-orders.action";
