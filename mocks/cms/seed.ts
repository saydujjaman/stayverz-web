import { siteConfig } from "@/config/site";
import { markdownToDocument } from "@/lib/content/outline";
import type { AuditActor } from "@/types/admin";
import type { ContentLocale, ContentPage, PageKind, PageTranslation } from "@/types/cms";
import { PROTECTED_PAGE_KINDS } from "@/types/cms";

/*
 * Sample website pages for development. Placeholder wording only: the legal
 * texts must be replaced by the client's approved legal copy before launch
 * (CMS_OPEN_QUESTIONS.md).
 */

const EDITOR: AuditActor = { id: "adm_super", name: "Stayverz Editorial", role: "super_admin" };
const DAY = 86_400_000;
const at = (daysAgo: number) => new Date(Date.UTC(2026, 10, 20) - daysAgo * DAY).toISOString();

function translation(title: string, summary: string, markdown: string): PageTranslation {
  return { title, summary, document: markdownToDocument(markdown), seo: { metaTitle: "", metaDescription: summary, ogImage: "", robotsIndex: true } };
}

const DRAFT_NOTE_EN = "> Sample text for development. Replace it with the approved copy before launch.";
const DRAFT_NOTE_BN = "> এটি ডেভেলপমেন্টের নমুনা লেখা। চালুর আগে অনুমোদিত লেখা দিয়ে বদলে দিন।";

const PAGES: { kind: Exclude<PageKind, "custom">; slug: string; content: Record<ContentLocale, PageTranslation> }[] = [
  {
    kind: "about",
    slug: "about-us",
    content: {
      en: translation("About Stayverz", "Stayverz helps hosts in Bangladesh run short-term rentals and helps guests find a trusted place to stay.", [
        "Stayverz is a short-term rental platform built for Bangladesh: hosts list homes, apartments and cottages, and guests book them with confidence.",
        "## What we do",
        "- Verified hosts and listings\n- Local payment methods\n- Support in English and Bangla",
        "## Our promise",
        "We check every listing before it goes live and keep guests and hosts informed at every step.",
      ].join("\n\n")),
      bn: translation("স্টেভার্জ সম্পর্কে", "স্টেভার্জ বাংলাদেশের হোস্টদের স্বল্পমেয়াদি ভাড়া পরিচালনায় এবং অতিথিদের নির্ভরযোগ্য থাকার জায়গা খুঁজতে সাহায্য করে।", [
        "স্টেভার্জ বাংলাদেশের জন্য তৈরি একটি স্বল্পমেয়াদি ভাড়ার প্ল্যাটফর্ম: হোস্টরা বাড়ি, অ্যাপার্টমেন্ট ও কটেজ যোগ করেন, অতিথিরা নিশ্চিন্তে বুক করেন।",
        "## আমরা যা করি",
        "- যাচাই করা হোস্ট ও লিস্টিং\n- স্থানীয় পেমেন্ট পদ্ধতি\n- ইংরেজি ও বাংলায় সাপোর্ট",
      ].join("\n\n")),
    },
  },
  {
    kind: "contact",
    slug: "contact-us",
    content: {
      en: translation("Contact us", "Reach the Stayverz support team by phone or through your account.", [
        `Call us on **${siteConfig.supportPhone}**, ${siteConfig.supportHours}, every day.`,
        "## Guests and hosts",
        "Signed-in guests and hosts can open a support request from their account. We answer most requests within a few hours.",
      ].join("\n\n")),
      bn: translation("যোগাযোগ", "ফোনে বা আপনার অ্যাকাউন্ট থেকে স্টেভার্জ সাপোর্ট টিমের সাথে যোগাযোগ করুন।", [
        `প্রতিদিন ${siteConfig.supportHours} **${siteConfig.supportPhone}** নম্বরে কল করুন।`,
        "## অতিথি ও হোস্ট",
        "সাইন ইন করা অতিথি ও হোস্টরা অ্যাকাউন্ট থেকে সাপোর্ট অনুরোধ পাঠাতে পারেন।",
      ].join("\n\n")),
    },
  },
  {
    kind: "terms",
    slug: "terms-and-conditions",
    content: {
      en: translation("Terms and Conditions", "The rules for using Stayverz as a guest or a host.", [DRAFT_NOTE_EN, "## 1. Using Stayverz", "By creating an account you agree to these terms.", "## 2. Bookings", "A booking is confirmed when the host accepts it and payment succeeds."].join("\n\n")),
      bn: translation("শর্তাবলী", "অতিথি বা হোস্ট হিসেবে স্টেভার্জ ব্যবহারের নিয়ম।", [DRAFT_NOTE_BN, "## ১. স্টেভার্জ ব্যবহার", "অ্যাকাউন্ট খুললে আপনি এই শর্তাবলীতে সম্মত হন।"].join("\n\n")),
    },
  },
  {
    kind: "privacy",
    slug: "privacy-policy",
    content: {
      en: translation("Privacy Policy", "What personal data Stayverz collects, why, and how you can control it.", [DRAFT_NOTE_EN, "## Data we collect", "- Account details\n- Booking and payment records\n- Messages with hosts and support", "## Your choices", "You can download or delete your account data from your account settings."].join("\n\n")),
      bn: translation("গোপনীয়তা নীতি", "স্টেভার্জ কোন ব্যক্তিগত তথ্য সংগ্রহ করে, কেন করে এবং আপনি কীভাবে নিয়ন্ত্রণ করবেন।", [DRAFT_NOTE_BN, "## আমরা যে তথ্য সংগ্রহ করি", "- অ্যাকাউন্টের তথ্য\n- বুকিং ও পেমেন্টের রেকর্ড"].join("\n\n")),
    },
  },
  {
    kind: "refund",
    slug: "cancellation-and-refund-policy",
    content: {
      en: translation("Cancellation and Refund Policy", "How cancellations work and when guests receive a refund.", [DRAFT_NOTE_EN, "## Cancelling a booking", "Each listing shows its cancellation policy before you book.", "## Refunds", "Approved refunds go back to the original payment method."].join("\n\n")),
      bn: translation("বাতিল ও রিফান্ড নীতি", "বুকিং বাতিল কীভাবে হয় এবং অতিথিরা কখন রিফান্ড পান।", [DRAFT_NOTE_BN, "## বুকিং বাতিল", "বুক করার আগে প্রতিটি লিস্টিং তার বাতিল নীতি দেখায়।"].join("\n\n")),
    },
  },
];

export function seedPages(): ContentPage[] {
  return PAGES.map((page, index) => ({
    id: `page_${page.kind}`,
    kind: page.kind,
    slug: page.slug,
    protected: PROTECTED_PAGE_KINDS.includes(page.kind),
    status: "published",
    draft: { slug: page.slug, translations: structuredClone(page.content) },
    published: structuredClone(page.content),
    publishedSlug: page.slug,
    unpublishedChanges: [],
    version: 1,
    createdAt: at(60 + index),
    updatedAt: at(10 + index),
    updatedBy: EDITOR,
    publishedAt: at(10 + index),
    publishedBy: EDITOR,
  }));
}
