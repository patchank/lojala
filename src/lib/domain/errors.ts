export const ERROR_KEYS = {
  generic: "errors.generic",
  unauthorized: "errors.unauthorized",
  forbidden: "errors.forbidden",
  notFound: "errors.notFound",
  invalidInput: "errors.invalidInput",
  nameRequired: "errors.nameRequired",
  nameTooLong: "errors.nameTooLong",
  emailInvalid: "errors.emailInvalid",
  passwordTooShort: "errors.passwordTooShort",
  invalidCredentials: "errors.invalidCredentials",
  emailInUse: "errors.emailInUse",
  popupClosed: "errors.popupClosed",
  authProviderDisabled: "errors.authProviderDisabled",
  networkError: "errors.networkError",
  sessionSyncFailed: "errors.sessionSyncFailed",
  selfStampNotAllowed: "errors.selfStampNotAllowed",
  dailyCapReached: "errors.dailyCapReached",
  slugInvalid: "errors.slugInvalid",
  slugTaken: "errors.slugTaken",
  inviteNotFound: "errors.inviteNotFound",
  inviteExpired: "errors.inviteExpired",
  inviteAlreadyUsed: "errors.inviteAlreadyUsed",
  inviteRevoked: "errors.inviteRevoked",
  cannotRemoveLastOwner: "errors.cannotRemoveLastOwner",
  atLeastOneActiveStamp: "errors.atLeastOneActiveStamp",
  baseLevelRequired: "errors.baseLevelRequired",
  duplicateLevelCards: "errors.duplicateLevelCards",
  levelNeedsMilestone: "errors.levelNeedsMilestone",
  duplicateMilestoneThreshold: "errors.duplicateMilestoneThreshold",
  fileTooLarge: "errors.fileTooLarge",
  invalidFileType: "errors.invalidFileType",
  blobNotConfigured: "errors.blobNotConfigured",
  businessSuspended: "errors.businessSuspended",
  customerNotFound: "errors.customerNotFound",
  stampNotAvailable: "errors.stampNotAvailable",
  undoWindowExpired: "errors.undoWindowExpired",
  undoAlreadyDone: "errors.undoAlreadyDone",
  undoBlockedRewardRedeemed: "errors.undoBlockedRewardRedeemed",
  undoBlockedNewerStamp: "errors.undoBlockedNewerStamp",
  rewardNotAvailable: "errors.rewardNotAvailable",
  rewardExpired: "errors.rewardExpired",
  reasonRequired: "errors.reasonRequired",
  invalidQrCode: "errors.invalidQrCode",
  tooManyRequests: "errors.tooManyRequests",
  resetCodeInvalid: "errors.resetCodeInvalid",
  passwordsDoNotMatch: "errors.passwordsDoNotMatch",
} as const;

export type ErrorKey = (typeof ERROR_KEYS)[keyof typeof ERROR_KEYS];

/**
 * Maps Firebase client auth error codes to localized i18n keys (zero hardcoded UI text).
 */
export function mapFirebaseAuthErrorToKey(code?: string): ErrorKey {
  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return ERROR_KEYS.invalidCredentials;
    case "auth/email-already-in-use":
      return ERROR_KEYS.emailInUse;
    case "auth/invalid-email":
      return ERROR_KEYS.emailInvalid;
    case "auth/weak-password":
      return ERROR_KEYS.passwordTooShort;
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
      return ERROR_KEYS.popupClosed;
    case "auth/operation-not-allowed":
      return ERROR_KEYS.authProviderDisabled;
    case "auth/network-request-failed":
      return ERROR_KEYS.networkError;
    case "auth/too-many-requests":
      return ERROR_KEYS.tooManyRequests;
    case "auth/expired-action-code":
    case "auth/invalid-action-code":
      return ERROR_KEYS.resetCodeInvalid;
    default:
      return ERROR_KEYS.generic;
  }
}
