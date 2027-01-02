import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { DELETE_ACCOUNT, PRIVACY, TERMS } from "./legal.ts";

test("privacy and terms name the camera, photos, and a helper, and invent no price", () => {
  const privacy = PRIVACY.paragraphs.join(" ");
  const terms = TERMS.paragraphs.join(" ");
  assert.match(privacy, /photo/i);
  assert.match(privacy, /not served on a web link/i);
  assert.match(privacy, /how full the room looks on this phone/);
  assert.match(privacy, /does not send the photo to a cloud reader/);
  assert.match(privacy, /Photos and password hashes are not in that copy/);
  assert.doesNotMatch(privacy, /sent to be read for pricing/i);
  assert.doesNotMatch(privacy, /photo leaves the phone/i);
  assert.match(privacy, /Look around/i);
  assert.match(privacy, /Neatly OS/);
  assert.match(privacy, /hash/);
  assert.match(privacy, /same hash can be stored on the Neatly OS server/);
  assert.match(privacy, /Questions go to hello@neatlyos\.com\./);
  assert.match(terms, /Questions go to hello@neatlyos\.com\./);
  assert.doesNotMatch(`${privacy} ${terms}`, /neatlynash\.com/);
  assert.match(terms, /consent/i);
  assert.match(terms, /Photos are not included/i);
  assert.match(terms, /helper/i);
  assert.match(terms, /free/i);
  assert.match(terms, /apple\.com\/legal/);
  assert.match(privacy, /Delete this account/);
  assert.match(privacy, /hello@neatlyos\.com/);
  assert.match(privacy, /share-code copy, or a pay-account copy/);
  assert.match(terms, /Delete this account/);
  assert.match(terms, /hello@neatlyos\.com/);
  assert.match(DELETE_ACCOUNT.confirm, /hello@neatlyos\.com/);
  assert.match(DELETE_ACCOUNT.done, /server sign-in, a share-code copy, or a pay-account copy/);
  assert.doesNotMatch(`${privacy} ${terms}`, /lorem|ipsum|\$4\.99|555-01/i);
  const screen = readFileSync(new URL("../components/daybook.tsx", import.meta.url), "utf8");
  const legal = readFileSync(new URL("../components/legal.tsx", import.meta.url), "utf8");
  assert.match(screen, /LegalScreen/);
  assert.match(screen, /LegalLinks/);
  assert.match(screen, /DELETE_ACCOUNT\.label/);
  assert.match(screen, /DELETE_ACCOUNT/);
  assert.match(screen, /openBook\(\)\.wipe\(\)/);
  assert.match(screen, /openPhotos\(\)\.clear\(\)/);
  assert.match(screen, /mailto:hello@neatlyos\.com/);
  assert.doesNotMatch(screen, /hello@neatlynash\.com/);
  assert.match(legal, /Privacy/);
  assert.match(legal, /Terms/);
});

test("the privacy manifest collects the share-code book, the sign-in user id, and not a room photo", () => {
  const manifest = readFileSync(new URL("../../ios/App/App/PrivacyInfo.xcprivacy", import.meta.url), "utf8");
  assert.match(manifest, /<key>NSPrivacyTracking<\/key>\s*<false\/>/);
  assert.match(manifest, /<key>NSPrivacyTrackingDomains<\/key>\s*<array\/>/);
  const collected = [
    "NSPrivacyCollectedDataTypeName",
    "NSPrivacyCollectedDataTypeEmailAddress",
    "NSPrivacyCollectedDataTypePhoneNumber",
    "NSPrivacyCollectedDataTypeOtherUserContactInfo",
    "NSPrivacyCollectedDataTypeOtherFinancialInfo",
    "NSPrivacyCollectedDataTypeOtherUserContent",
    "NSPrivacyCollectedDataTypeUserID",
  ];
  for (const type of collected) {
    const at = manifest.indexOf(`<string>${type}</string>`);
    assert.notEqual(at, -1, type);
    const block = manifest.slice(manifest.lastIndexOf("<dict>", at), manifest.indexOf("</dict>", at));
    assert.match(block, /<key>NSPrivacyCollectedDataTypeLinked<\/key>\s*<true\/>/);
    assert.match(block, /<key>NSPrivacyCollectedDataTypeTracking<\/key>\s*<false\/>/);
    assert.match(block, /<string>NSPrivacyCollectedDataTypePurposeAppFunctionality<\/string>/);
    assert.doesNotMatch(block, /PurposeAnalytics|PurposeThirdPartyAdvertising|PurposeDevelopersAdvertising|PurposeProductPersonalization/);
  }
  assert.doesNotMatch(manifest, /NSPrivacyCollectedDataTypePhotosorVideos|NSPrivacyCollectedDataTypeAudioData|NSPrivacyCollectedDataTypePreciseLocation|NSPrivacyCollectedDataTypeCoarseLocation|NSPrivacyCollectedDataTypePaymentInfo|NSPrivacyCollectedDataTypePhysicalAddress/);
});

test("the privacy manifest ships in the app bundle and declares no unused required-reason APIs", () => {
  const manifest = readFileSync(new URL("../../ios/App/App/PrivacyInfo.xcprivacy", import.meta.url), "utf8");
  const project = readFileSync(new URL("../../ios/App/App.xcodeproj/project.pbxproj", import.meta.url), "utf8");
  const appDelegate = readFileSync(new URL("../../ios/App/App/AppDelegate.swift", import.meta.url), "utf8");
  const sceneDelegate = readFileSync(new URL("../../ios/App/App/SceneDelegate.swift", import.meta.url), "utf8");
  const pkg = readFileSync(new URL("../../package.json", import.meta.url), "utf8");

  assert.match(project, /PrivacyInfo\.xcprivacy in Resources/);
  assert.match(manifest, /<key>NSPrivacyTracking<\/key>\s*<false\/>/);
  assert.match(manifest, /<key>NSPrivacyAccessedAPITypes<\/key>\s*<array\/>/);
  assert.doesNotMatch(
    manifest,
    /NSPrivacyAccessedAPICategoryUserDefaults|NSPrivacyAccessedAPICategoryFileTimestamp|NSPrivacyAccessedAPICategoryDiskSpace|NSPrivacyAccessedAPICategorySystemBootTime|NSPrivacyAccessedAPICategoryActiveKeyboards|CA92\.1|C617\.1|E174\.1|35F9\.1/,
  );
  assert.doesNotMatch(
    `${appDelegate}\n${sceneDelegate}`,
    /UserDefaults|systemUptime|mach_absolute_time|creationDate|modificationDate|volumeAvailableCapacity|statfs|activeInputModes/,
  );
  assert.doesNotMatch(pkg, /@capacitor\/preferences|@capacitor\/filesystem|@capacitor\/device/);
});

test("the iPhone binary requires arm64, matching iOS 15", () => {
  const info = readFileSync(new URL("../../ios/App/App/Info.plist", import.meta.url), "utf8");
  const project = readFileSync(new URL("../../ios/App/App.xcodeproj/project.pbxproj", import.meta.url), "utf8");
  assert.match(info, /<key>UIRequiredDeviceCapabilities<\/key>\s*<array>\s*<string>arm64<\/string>\s*<\/array>/);
  assert.doesNotMatch(info, /armv7/);
  assert.match(project, /IPHONEOS_DEPLOYMENT_TARGET = 15\.0;/);
});

test("the iPhone binary copyright matches the listing year", () => {
  const info = readFileSync(new URL("../../ios/App/App/Info.plist", import.meta.url), "utf8");
  assert.match(info, /<key>NSHumanReadableCopyright<\/key>\s*<string>2027 Neatly OS<\/string>/);
});
