/** Gemini Developer API model the Firebase models page marks as billing-not-required. */
export const CLOUD_MODEL_ID = "gemini-3.5-flash-lite";

export const JPEG = "image/jpeg";
export const PNG = "image/png";

export const HEADLINES = {
  imageStayed: "Image stayed on device.",
  imageUnconfirmed:
    "Image was not attached to the cloud request. On-device execution was not reported by the SDK.",
  imageMayHaveLeft:
    "Image may have left the device: the photo step reported in-cloud inference.",
  onDeviceUnavailable: "On-device model unavailable. Image was not sent to the cloud.",
  onDeviceUnavailableRules:
    "On-device unavailable, using rules fallback. The typed note was read by rules, not by a model. The photo was not read and was not sent to the cloud.",
  policyRefused:
    "Photo step refused because the policy is not only-on-device. Image was not sent.",
  badImageType: "Image type is not JPEG or PNG, so it was not sent to either model.",
  noImageOnDevice: "No image was provided. The note ran on device.",
  noImageUnconfirmed:
    "No image was provided. On-device execution was not reported by the SDK.",
  textStayed: "Text stayed on device.",
  textToCloud: "Text fields went to the cloud. The image was not attached.",
  textOnDevice: "Text polish ran on device. The image was not attached.",
  textUnconfirmed:
    "Text polish was requested from the cloud model. The SDK did not report where it ran. The image was not attached.",
  textFailed: "Cloud text polish failed. The image was not attached, and there is no retry.",
  textRefusedImage:
    "Cloud text polish refused because the prompt contained the image payload.",
  readingUnparsed: "Reading could not be parsed. No value was guessed.",
} as const;
