import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { PRIVACY, TERMS } from "./legal.ts";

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
  assert.doesNotMatch(`${privacy} ${terms}`, /lorem|ipsum|\$4\.99|555-01/i);
  const screen = readFileSync(new URL("../components/daybook.tsx", import.meta.url), "utf8");
  const legal = readFileSync(new URL("../components/legal.tsx", import.meta.url), "utf8");
  assert.match(screen, /LegalScreen/);
  assert.match(screen, /LegalLinks/);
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
