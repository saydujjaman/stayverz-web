import "server-only";

import { dayOfMonth, differenceInDays, eachDate, formatIsoDate, isIsoDate, type IsoDate } from "@/lib/dates/iso-date";
import { formatAmount } from "@/lib/format/money";
import { basePrice, listingCalendar } from "./calendar-store";
import type { PageView } from "@/types/page";
import { LISTING_IDS } from "./fixtures";
import {
  amount,
  back,
  banner,
  chevron,
  choice,
  chips,
  dialog,
  field,
  fields,
  go,
  link,
  linkbar,
  option,
  options,
  row,
  rows,
  segments,
  stat,
  stats,
  submit,
  suggestion,
  tagged,
  toggle,
} from "./page-kit";
import { samplePhoto } from "./photos";

function autoReplyPage(): PageView {
  return {
    back: link("Messages", "/host/messages"),
    eyebrow: null,
    title: "Assistant replies for you",
    subtitle: "It answers simple questions in Bangla or English, day and night. You see every message.",
    headerAction: null,
    assistant: suggestion("msg_drafts", "2 drafts need you", "Farhana asks for a family price for 5 nights. Rahim asks for a late check-out.", [
      { label: "Open drafts", href: "/host/messages" },
      { label: "Later" },
    ]),
    blocks: [
      rows([row("autoReply", "bolt", "Turn on auto-reply", "Replies within 1 minute. Guests see an \"AI\" label", toggle("autoReply", true))]),
      rows(
        [
          row("checkin", "key", "Check-in, check-out and Wi-Fi", "From your listing and house manual", toggle("topic_checkin", true)),
          row("directions", "globe", "Directions and parking", "From your listing", toggle("topic_directions", true)),
          row("amenities", "home", "Amenities and house rules", "From your listing", toggle("topic_amenities", true)),
          row("tips", "star", "Nearby food and beach tips", "Only places you added", toggle("topic_tips", false)),
        ],
        { title: "It can answer" },
      ),
      chips(
        "alwaysAsk",
        [choice("price", "Price and discounts"), choice("refunds", "Refunds and money"), choice("dates", "Date changes"), choice("guests", "Extra guests"), choice("complaints", "Complaints")],
        ["price", "refunds", "dates", "guests", "complaints"],
        { title: "It always asks you first", description: "For these the Assistant writes a draft and waits for you." },
      ),
      rows(
        [
          row("bus", "chat", "Directions from the bus stand", "\"From Kolatoli bus stand take a CNG to...\"", go("Edit", "/host/messages/auto-reply")),
          row("late", "chat", "Late check-in", "\"No problem, our caretaker Karim bhai...\"", go("Edit", "/host/messages/auto-reply")),
          row("early", "chat", "Early check-in", "\"We can try. If the flat is ready by...\"", go("Edit", "/host/messages/auto-reply")),
        ],
        { title: "Quick replies", action: link("Add", "/host/messages/auto-reply") },
      ),
      stats([stat("Answered this week", "38", "by the Assistant"), stat("Waiting for you", "2", "drafts"), stat("Average reply", "1 min", "was 42 min")]),
    ],
    form: { id: "messages.auto-reply", buttons: [submit("Save")] },
  };
}

function quotationPage(): PageView {
  return {
    back: link("Chat with Farhana Kabir", "/host/messages?thread=thr_farhana"),
    eyebrow: null,
    title: "Send Farhana a price",
    subtitle: "She asked for 5 nights for a family of 6. The dates are held for her while she decides.",
    headerAction: null,
    assistant: suggestion("msg_good_price", "Good price", "BDT 50,000 is close to what families paid in January. Most accept within 6 hours."),
    blocks: [
      fields(
        [
          field("listing", "Listing", "Hill house with garden", { readOnly: true }),
          field("dates", "Dates", "Wed 6 – Mon 11 Jan · 5 nights", { readOnly: true }),
          field("guests", "Guests", "6 (4 adults, 2 children)", { readOnly: true }),
          field("normal", "Normal price", "BDT 56,000", { readOnly: true }),
        ],
        { title: "Stay" },
      ),
      fields([field("total", "Total for 5 nights", "BDT 50,000"), field("saves", "Guest saves", "BDT 6,000 (11%)", { readOnly: true })], { title: "Your price" }),
      rows([row("hold", "clock", "Hold 6 – 11 Jan for 24 hours", "Nobody else can book these nights until Farhana pays or the time ends", tagged("24 hours", "primary"))], { title: "Hold the dates" }),
      fields([field("message", "Farhana sees this", "Special family price for your trip. It includes the BBQ in the garden. Pay within 24 hours to confirm.", { span: 2 })], { title: "Message" }),
      banner("2 of 5 quotations are open on this listing. Farhana pays on Stayverz by bKash, Nagad or card."),
    ],
    form: { id: "messages.quotation", buttons: [back("Cancel", "/host/messages?thread=thr_farhana"), submit("Send quotation", "send")] },
  };
}

function earningsPage(): PageView {
  return {
    back: null,
    eyebrow: null,
    title: "Earnings",
    subtitle: "Money is sent every day after midnight on the check-in day. Minimum payout BDT 500.",
    headerAction: null,
    assistant: suggestion("earn_tax_ready", "Your tax statement is ready", "July to December 2026, with each payout and the host fee. Your accountant can use it as it is.", [
      { label: "Download PDF", href: "/host/earnings/tax" },
      { label: "Later" },
    ]),
    blocks: [
      linkbar("Your places were 74% booked in the last 30 days", link("See performance", "/host/earnings/performance")),
      stats([stat("Paid this month", "BDT 1,76,400", "12 stays"), stat("Coming next", "BDT 32,592", "Rahim · 18 Dec"), stat("This year", "BDT 14,62,000", "+18% on 2025")]),
      rows(
        [
          row("p1", "wallet", "BDT 12,610 to bKash ···678", "Sadia · 18–20 Dec · after host fee 3%", tagged("On its way", "primary")),
          row("p2", "wallet", "BDT 18,720 to bKash ···678", "Tonmoy · 10–13 Dec", tagged("Paid", "teal")),
          row("p3", "wallet", "BDT 6,305 to bKash ···678", "Mitu · 8 Dec", tagged("Paid", "teal")),
          row("p4", "wallet", "BDT 31,200 to Dutch-Bangla Bank ••••4821", "Hill house · 1–5 Dec", tagged("Paid", "teal")),
        ],
        { title: "Payouts", action: link("Download statement", "/host/earnings/tax") },
      ),
      rows(
        [
          row("bkash", "wallet", "bKash · 01711-XXX678", "Default · Sea-view flat", tagged("Default", "teal")),
          row("bank", "wallet", "Dutch-Bangla Bank ••••4821", "Hill house", { kind: "none" }),
        ],
        { title: "Payout methods", action: link("Add method", "/host/earnings/payout-methods/new") },
      ),
    ],
    form: null,
  };
}

function addPayoutPage(): PageView {
  return {
    back: link("Earnings", "/host/earnings"),
    eyebrow: null,
    title: "Where should we send your money?",
    subtitle: "Paid every day after midnight on the check-in day. Minimum payout is BDT 500.",
    headerAction: null,
    assistant: suggestion("earn_name_nid", "Name must match your NID", "Payouts to a different name are held for a check. \"Nusrat Jahan\" matches your NID."),
    blocks: [
      options(
        "method",
        "nagad",
        [option("bkash", "bKash", "Arrives in 1 day"), option("nagad", "Nagad", "Arrives in 1 day"), option("bank", "Bank account", "3–5 working days")],
        { title: "Choose a method", columns: 3 },
      ),
      fields(
        [
          field("accountName", "Account name (same as your NID)", "Nusrat Jahan"),
          field("number", "Nagad number", "01819-XXX245"),
          field("accountType", "Account type", "Personal"),
          field("main", "Make this my main method", "No, keep bKash as main"),
        ],
        { title: "Nagad details" },
      ),
      banner("We send a code to 01819-XXX245 to confirm the number is yours."),
      rows([row("methods", "wallet", "bKash ••••678 (main) · Dutch-Bangla Bank ••••4821", "2 methods now", go("Edit", "/host/earnings"))], { title: "Your methods" }),
    ],
    form: { id: "earnings.payout-method", buttons: [back("Cancel", "/host/earnings"), submit("Send code", "send-code")] },
  };
}

function taxPage(): PageView {
  return {
    back: link("Earnings", "/host/earnings"),
    eyebrow: null,
    title: "Tax and statements",
    subtitle: "Download your earnings for your tax return. Each statement shows bookings, fees and payouts.",
    headerAction: null,
    assistant: suggestion("earn_tin", "Add your TIN", "Statements with a TIN are easier to use for your return. It takes 1 minute.", [{ label: "Add TIN" }, { label: "Later" }]),
    blocks: [
      stats([stat("Earned in 2026", "BDT 14,62,000", "112 bookings"), stat("Stayverz fees", "BDT 43,860", "3% host fee"), stat("Paid out", "BDT 14,18,140", "to bKash and bank")]),
      fields([field("tin", "TIN (e-TIN)", "", { placeholder: "Add your 12-digit TIN" }), field("statementName", "Name on statements", "Nusrat Jahan")], { title: "Tax details" }),
      rows(
        [
          row("nov", "upload", "November 2026", "12 bookings · BDT 1,48,200", go("PDF", "/host/earnings/tax")),
          row("oct", "upload", "October 2026", "10 bookings · BDT 1,21,500", go("PDF", "/host/earnings/tax")),
          row("sep", "upload", "September 2026", "9 bookings · BDT 98,300", go("PDF", "/host/earnings/tax")),
          row("year", "upload", "Year summary 2025–26", "July to June, for your return", go("PDF", "/host/earnings/tax")),
        ],
        { title: "Monthly statements", action: link("Download all 2026", "/host/earnings/tax") },
      ),
      banner("Stayverz does not give tax advice. Ask a tax adviser what you need to pay."),
    ],
    form: { id: "earnings.tax", buttons: [submit("Save tax details")] },
  };
}

function performancePage(query: Record<string, string>): PageView {
  const range = query.range === "90" ? "90" : query.range === "year" ? "year" : "30";
  const href = (value: string) => (value === "30" ? "/host/earnings/performance" : `/host/earnings/performance?range=${value}`);
  return {
    back: link("Earnings", "/host/earnings"),
    eyebrow: null,
    title: "How your places are doing",
    subtitle: "Last 30 days, compared with similar places in Cox's Bazar.",
    headerAction: null,
    assistant: suggestion("earn_hill_few", "Hill house: why so few?", "Only 6 of 312 visitors book. Photos show 4 bedrooms but only 2 are listed. Fix the rooms?", [
      { label: "Fix rooms", href: `/host/listings/${LISTING_IDS.hillHouse}` },
      { label: "Later" },
    ]),
    blocks: [
      segments(
        [
          { label: "30 days", href: href("30") },
          { label: "90 days", href: href("90") },
          { label: "This year", href: href("year") },
        ],
        href(range),
      ),
      stats([
        stat("Booked nights", "74%", "+9% vs similar"),
        stat("Average price", "BDT 6,850", "Similar: BDT 6,600"),
        stat("Reply time", "1 min", "Assistant on"),
        stat("Rating", "4.8", "46 reviews"),
      ]),
      rows(
        [
          row("sea", "home", "Sea-view 2-bedroom flat", "82% booked · BDT 7,100 · 4.9", tagged("Doing well", "teal")),
          row("hill", "home", "Hill house with garden", "56% booked · BDT 11,400 · 4.7", tagged("Needs work", "warning")),
          row("banani", "home", "Family flat in Banani", "Draft · step 5 of 8", tagged("Draft", "neutral")),
        ],
        { title: "By listing" },
      ),
      {
        kind: "rows",
        title: "Views to bookings · Hill house",
        description: null,
        action: null,
        rows: [
          row("seen", null, "Seen in search", null, { kind: "text", text: "2,140" }),
          row("opened", null, "Opened the listing", null, { kind: "text", text: "312" }),
          row("started", null, "Started booking", null, { kind: "text", text: "19" }),
          row("booked", null, "Booked", null, { kind: "text", text: "6" }),
        ],
      },
    ],
    form: null,
  };
}

const pauseDialog = dialog({
  title: "Pause all listings?",
  body: "Guests cannot book until you turn them back on. Booked stays still go ahead.",
  confirmLabel: "Pause listings",
  cancelLabel: "Keep live",
  tone: "danger",
  formId: "account.pause",
  intent: "pause",
});

function accountPage(): PageView {
  return {
    back: link("Today", "/host/dashboard"),
    eyebrow: null,
    title: "Account",
    subtitle: "Nusrat Jahan · host since 2024 · NID verified",
    headerAction: null,
    assistant: suggestion("acc_protected", "Your payouts are protected", "2-step is on, so any change to payout methods needs a code sent to your phone."),
    blocks: [
      rows(
        [
          row("profile", "guests", "Host profile", "What guests see about you", chevron, { href: "/host/account/profile" }),
          row("payouts", "wallet", "Payout methods", "bKash ••••678 · Dutch-Bangla Bank ••••4821", chevron, { href: "/host/earnings" }),
          row("team", "guests", "Co-hosts and team", "1 co-host · 1 invite waiting", chevron, { href: "/host/account/team" }),
          row("notifications", "bell", "Notifications", "SMS, app and email", chevron, { href: "/host/account/notifications" }),
          row("reviews", "star", "Reviews", "2 need a reply", tagged("2 new", "primary"), { href: "/host/account/reviews" }),
          row("invite", "upload", "Invite a host", "Get BDT 2,000 for each new host", chevron, { href: "/host/account/invite" }),
        ],
        { title: "Hosting" },
      ),
      rows(
        [
          row("security", "lock", "Login and security", "Phone 01711-XXX678 · 2-step on", chevron, { href: "/host/account/security" }),
          row("nid", "shield", "NID verification", "Verified 12 Mar 2024", tagged("Verified", "teal")),
          row("language", "globe", "Language", "বাংলা and English", { kind: "text", text: "English" }),
          row("travel", "home", "Switch to travelling", "Book stays with the same account", chevron),
        ],
        { title: "You" },
      ),
      rows([row("pause", "close", "Pause all listings", "Guests cannot book. Booked stays still go ahead", { kind: "dialog", label: "Pause", tone: "danger", dialog: pauseDialog }, { titleTone: "danger" })]),
    ],
    form: null,
  };
}

function reviewsPage(query: Record<string, string>): PageView {
  const tab = query.tab === "all" ? "all" : query.tab === "low" ? "low" : "needs";
  const href = (value: string) => (value === "needs" ? "/host/account/reviews" : `/host/account/reviews?tab=${value}`);
  return {
    back: link("Account", "/host/account"),
    eyebrow: null,
    title: "Reviews",
    subtitle: "46 reviews · 4.8 overall. Replying shows guests you care.",
    headerAction: null,
    assistant: suggestion("acc_low_first", "Reply to low ratings first", "Guests read 3-star reviews most. A calm reply makes them 2 times more likely to book."),
    blocks: [
      stats([stat("Clean", "4.9"), stat("Accurate", "4.8"), stat("Check-in", "4.9"), stat("Value", "4.6", "lowest")]),
      segments(
        [
          { label: "Needs reply (2)", href: href("needs") },
          { label: "All", href: href("all") },
          { label: "Low ratings", href: href("low") },
        ],
        href(tab),
      ),
      {
        kind: "review",
        title: null,
        description: null,
        action: null,
        review: {
          id: "rev_imran",
          author: "Imran Hossain",
          stars: 3,
          text: "Great view and clean flat. But the generator was off for 2 hours on the first night and nobody told us.",
          meta: "Sea-view flat · 14 – 16 Nov",
        },
      },
      fields(
        [
          field(
            "reply",
            "Draft by Assistant · edit before posting",
            "Thank you Imran bhai. Sorry about the generator. It was being repaired that night and we should have told you. It is fixed now with full backup.",
            { span: 2, multiline: true },
          ),
        ],
        { title: "Your reply (public)" },
      ),
      { kind: "actions", title: null, description: null, action: null },
      {
        kind: "review",
        title: null,
        description: null,
        action: null,
        review: { id: "rev_mitu", author: "Mitu Das", stars: 5, text: "Perfect for a family. The caretaker Karim bhai was very helpful.", meta: "Sea-view flat · 5 – 8 Dec" },
      },
    ],
    form: { id: "account.review-reply", buttons: [submit("Skip", "skip", "text"), submit("Post reply", "post")] },
  };
}

function notificationsSettingsPage(): PageView {
  const matrixRow = (name: string, icon: "calendar" | "chat" | "wallet" | "warning" | "star" | "tag", title: string, subtitle: string, values: boolean[]) => ({
    name,
    icon,
    title,
    subtitle,
    values,
  });
  return {
    back: link("Account", "/host/account"),
    eyebrow: null,
    title: "Notifications",
    subtitle: "Choose how we reach you. Booking and safety messages always come by SMS.",
    headerAction: null,
    assistant: suggestion("acc_night", "You miss messages at night", "3 guests waited over 6 hours last week. The Assistant can reply at night for you.", [
      { label: "Turn on", href: "/host/messages/auto-reply" },
      { label: "Not now" },
    ]),
    blocks: [
      {
        kind: "matrix",
        title: null,
        description: null,
        action: null,
        columns: ["SMS", "App", "Email"],
        rows: [
          matrixRow("bookings", "calendar", "New bookings and requests", "Answer requests within 24 hours", [true, true, true]),
          matrixRow("messages", "chat", "Guest messages", "When the Assistant cannot answer", [false, true, false]),
          matrixRow("payouts", "wallet", "Payouts sent", "Every payout to bKash or bank", [true, true, true]),
          matrixRow("changes", "warning", "Cancellations and changes", "Date changes, no-shows, claims", [true, true, true]),
          matrixRow("reviews", "star", "New reviews", "When a guest reviews you", [false, true, true]),
          matrixRow("tips", "tag", "Tips and price ideas", "From the Assistant, once a week", [false, false, true]),
        ],
      },
      rows([row("dnd", "clock", "Do not disturb", "11:00 pm to 7:00 am · urgent booking SMS still come", toggle("doNotDisturb", true))], { title: "Quiet hours" }),
      options("smsLanguage", "bn", [option("bn", "বাংলা", "Bangla SMS"), option("en", "English", "English SMS")], { title: "Language for SMS" }),
    ],
    form: { id: "account.notifications", buttons: [submit("Save")] },
  };
}

function teamPage(): PageView {
  return {
    back: link("Account", "/host/account"),
    eyebrow: null,
    title: "Co-hosts and team",
    subtitle: "People who help you run your places. Payouts always go to you, the listing owner.",
    headerAction: null,
    assistant: suggestion("acc_karim", "Karim checks in most guests", "Let him mark no-shows too, so you do not have to be there. It is already on."),
    blocks: [
      rows(
        [
          row("karim", null, "Karim Bhuiyan · caretaker", "Sea-view flat, Hill house · check-ins and guest help", tagged("Co-host", "teal"), { avatar: { src: samplePhoto("people/cohost-1.png"), initials: "KB" } }),
          row("sajib", null, "sajib@mail.com", "Invited 2 days ago", tagged("Waiting", "warning"), { avatar: { src: samplePhoto("people/cohost-2.png"), initials: "S" } }),
        ],
        { title: "Your team", action: link("Invite someone", "/host/account/team") },
      ),
      rows(
        [
          row("calendar", "calendar", "Calendar", "Open and block nights", toggle("perm_calendar", true)),
          row("messages", "chat", "Messages", "Reply to guests", toggle("perm_messages", true)),
          row("checkin", "key", "Check-in", "Mark guests as arrived, mark no-shows", toggle("perm_checkin", true)),
          row("prices", "tag", "Prices and discounts", "Change prices", toggle("perm_prices", false)),
          row("earnings", "wallet", "Earnings", "See payouts", toggle("perm_earnings", false)),
        ],
        { title: "What Karim can do" },
      ),
      banner("Co-hosts cannot change payout methods or get a share of payouts. Pay your team outside Stayverz."),
    ],
    form: { id: "account.team", buttons: [submit("Save")] },
  };
}

function profilePage(): PageView {
  return {
    back: link("Account", "/host/account"),
    eyebrow: null,
    title: "Your host profile",
    subtitle: "This is what guests see on every listing. A real photo and a short intro build trust.",
    headerAction: null,
    assistant: suggestion("acc_photo", "Add a real photo", "Profiles with a clear face photo get 30% more bookings. You have no photo yet.", [{ label: "Upload photo" }, { label: "Later" }]),
    blocks: [
      {
        kind: "profile",
        title: null,
        description: null,
        action: null,
        name: "Nusrat Jahan",
        subtitle: "Host in Cox's Bazar since 2024 · replies in about 1 minute",
        photo: null,
        tags: [
          { label: "NID verified", tone: "teal" },
          { label: "4.8 · 46 reviews", tone: "neutral" },
          { label: "Top host", tone: "primary" },
        ],
      },
      fields(
        [
          field("introEn", "Intro (English)", "I grew up in Cox's Bazar and love sharing the quiet side of the beach. My caretaker Karim bhai lives next door.", { multiline: true }),
          field("introBn", "পরিচিতি (বাংলা)", "আমি কক্সবাজারে বড় হয়েছি। আমাদের কেয়ারটেকার করিম ভাই পাশেই থাকেন।", { multiline: true }),
        ],
        { title: "About you" },
      ),
      fields(
        [
          field("languages", "Languages", "বাংলা, English"),
          field("livesIn", "Lives in", "Kolatoli, Cox's Bazar"),
          field("work", "Work", "School teacher"),
          field("phone", "Shown to guests after booking", "Phone 01711-XXX678", { readOnly: true }),
        ],
        { title: "Details" },
      ),
      chips(
        "goodToKnow",
        [choice("family", "Family friendly"), choice("women", "Women travelling alone welcome"), choice("generator", "Generator backup"), choice("halal", "Halal kitchen"), choice("pets", "Pets welcome")],
        ["family", "women", "generator", "halal"],
        { title: "Good to know" },
      ),
    ],
    form: { id: "account.profile", buttons: [back("Preview", "/host/account/profile", "outline"), submit("Save profile")] },
  };
}

function invitePage(): PageView {
  return {
    back: link("Account", "/host/account"),
    eyebrow: null,
    title: "Invite a host, get BDT 2,000",
    subtitle: "When someone you invite finishes their first stay as a host, you both get BDT 2,000.",
    headerAction: null,
    assistant: suggestion("acc_hotel", "Know a hotel owner?", "Hotels with 10+ rooms get a free setup call from our team when you invite them.", [{ label: "Invite a hotel" }, { label: "Later" }]),
    blocks: [
      fields([field("link", "Share this link", "stayverz.com/host/invite/nusrat-48", { span: 2, readOnly: true })], { title: "Your link" }),
      rows([
        row("whatsapp", "upload", "Share on WhatsApp", "Most hosts join this way", go("Share", "https://wa.me/?text=stayverz.com%2Fhost%2Finvite%2Fnusrat-48")),
        row("facebook", "upload", "Share on Facebook", null, go("Share", "https://www.facebook.com/sharer/sharer.php?u=https%3A%2F%2Fstayverz.com%2Fhost%2Finvite%2Fnusrat-48")),
        row("sms", "chat", "Send by SMS", "To a phone number", go("Send", "sms:?body=stayverz.com/host/invite/nusrat-48")),
      ]),
      stats([stat("Invited", "5", "people"), stat("Joined", "3", "2 hosting now"), stat("You earned", "BDT 4,000", "added to payouts")]),
      rows(
        [
          row("tahmina", null, "Tahmina Akhter", "Joined · first guest stayed 12 Nov", amount(2000, "success"), { avatar: { src: null, initials: "TA" } }),
          row("mizanur", null, "Mizanur Rahman", "Joined · first guest stayed 3 Oct", amount(2000, "success"), { avatar: { src: samplePhoto("people/cohost-2.png"), initials: "MR" } }),
          row("faisal", null, "Faisal Hossain", "Joined · listing in review", tagged("Waiting", "warning"), { avatar: { src: samplePhoto("people/cohost-1.png"), initials: "FH" } }),
        ],
        { title: "People you invited" },
      ),
      banner("Reward is added to your next payout. The new host must not have hosted on Stayverz before."),
    ],
    form: null,
  };
}

function securityPage(): PageView {
  const logoutDialog = (device: string, intent: string) =>
    dialog({
      title: `Log out ${device}?`,
      body: "That device will need your phone number and a code to log in again.",
      confirmLabel: "Log out",
      tone: "danger",
      formId: "account.devices",
      intent,
    });
  return {
    back: link("Account", "/host/account"),
    eyebrow: null,
    title: "Login and security",
    subtitle: "Keep your account and your payouts safe.",
    headerAction: null,
    assistant: null,
    blocks: [
      rows(
        [
          row("phone", "lock", "Phone number", "01711-XXX678 · used to log in with a code", go("Change", "/host/account/security")),
          row("password", "lock", "Password", "Last changed 3 months ago", go("Change", "/host/account/security")),
          row("twoStep", "shield", "2-step verification", "A code by SMS for new devices and payout changes", toggle("twoStep", true, "account.two-step")),
        ],
        { title: "Login" },
      ),
      rows(
        [
          row("macbook", "globe", "MacBook · Chrome", "Dhaka · this device", tagged("Now", "teal")),
          row("iphone", "globe", "iPhone · Stayverz app", "Cox's Bazar · 2 hours ago", { kind: "dialog", label: "Log out", tone: "primary", dialog: logoutDialog("iPhone", "logout-iphone") }),
          row("android", "globe", "Android · Chrome", "Chattogram · 12 days ago", { kind: "dialog", label: "Log out", tone: "primary", dialog: logoutDialog("Android", "logout-android") }),
        ],
        { title: "Where you are logged in" },
      ),
      rows([
        row(
          "logoutAll",
          "close",
          "Log out of all other devices",
          "You stay logged in here",
          {
            kind: "dialog",
            label: "Log out all",
            tone: "danger",
            dialog: dialog({
              title: "Log out of all other devices?",
              body: "You stay logged in here. Other devices need a code to log in again.",
              confirmLabel: "Log out all",
              tone: "danger",
              formId: "account.devices",
              intent: "logout-all",
            }),
          },
          { titleTone: "danger" },
        ),
      ]),
      banner("Stayverz will never ask for your code or password by phone. Report it to us if someone does.", "warning"),
    ],
    form: null,
  };
}

function nightsTitle(start: IsoDate, end: IsoDate): string {
  const weekday = (date: IsoDate) => formatIsoDate(date, "weekdayShort");
  if (start === end) return `${weekday(start)} ${dayOfMonth(start)} ${formatIsoDate(start, "monthShort")}`;
  return `${weekday(start)} ${dayOfMonth(start)} – ${weekday(end)} ${dayOfMonth(end)} ${formatIsoDate(end, "monthShort")}`;
}

function editNightsPage(query: Record<string, string>): PageView | null {
  const listingId = query.listing ?? LISTING_IDS.seaView;
  const startText = query.start ?? "2026-12-24";
  const endText = query.end ?? startText;
  if (!isIsoDate(startText) || !isIsoDate(endText)) return null;
  const start = startText <= endText ? startText : endText;
  const end = startText <= endText ? endText : startText;
  const nights = differenceInDays(end, start) + 1;
  const calendarHref = `/host/calendar?listing=${listingId}&month=${start.slice(0, 7)}`;
  const calendar = listingCalendar(listingId);
  if (!calendar) return null;
  const dates = eachDate(start, end);
  const allBlocked = dates.every((date) => calendar.blocked.has(date));
  const price = calendar.prices.get(start) ?? basePrice(calendar, start);
  const note = calendar.notes.get(start) ?? "";
  const repairs = dates.some((date) => calendar.blocked.has(date) && calendar.notes.has(date));
  return {
    back: link("Calendar", calendarHref),
    eyebrow: null,
    title: nightsTitle(start, end),
    subtitle: `${nights} ${nights === 1 ? "night" : "nights"} selected · ${calendar.shortTitle}`,
    headerAction: null,
    assistant: repairs
      ? suggestion("cal_repairs", "Repairs done by 24 Dec?", "If the work finishes early, open 25 Dec. It is a holiday night and fills fast.", [
          { label: "Open 25 Dec", href: `/host/calendar/nights?listing=${listingId}&start=2026-12-25&end=2026-12-25` },
          { label: "Keep blocked", href: calendarHref },
        ])
      : null,
    blocks: [
      options(
        "availability",
        allBlocked ? "blocked" : "available",
        [option("available", "Open", "Guests can book these nights"), option("blocked", "Blocked", "You need them for repairs or family")],
        { title: "Availability" },
      ),
      fields([field("price", "Price for these nights", `BDT ${formatAmount(price)}`), field("similar", "Similar flats nearby", "BDT 7,200 to 9,000", { readOnly: true })], { title: "Price per night" }),
      fields([field("minNights", "Minimum nights", "2 nights"), field("noCheckIn", "Check-in not allowed on", "None")], { title: "Rules for these nights" }),
      fields([field("note", "Only you see this", note, { span: 2, placeholder: "Add a note for yourself" })], { title: "Private note" }),
    ],
    form: {
      id: `calendar.nights:${listingId}:${start}:${end}`,
      buttons: [back("Clear", calendarHref), submit(`Save ${nights} ${nights === 1 ? "night" : "nights"}`)],
    },
  };
}

function syncPage(query: Record<string, string>): PageView {
  const calendarHref = `/host/calendar?listing=${query.listing ?? LISTING_IDS.seaView}`;
  const connect = (provider: string) =>
    dialog({
      title: `Connect ${provider}`,
      body: "Paste the iCal link from that site's calendar settings. We check it every 15 minutes.",
      confirmLabel: "Connect",
      tone: "primary",
      field: { name: "icalUrl", label: "iCal link", placeholder: "https://…/calendar.ics" },
      formId: "calendar.sync",
      intent: `connect-${provider.toLowerCase().replace(/[^a-z]+/g, "-")}`,
    });
  return {
    back: link("Calendar", calendarHref),
    eyebrow: null,
    title: "Connect your other calendars",
    subtitle: "Two-way sync so the same night is never sold twice. We check every 15 minutes.",
    headerAction: null,
    assistant: suggestion("cal_bookingcom", "Booking.com booking on 1 Jan", "I blocked 1–2 Jan here so nobody books it twice."),
    blocks: [
      rows(
        [
          row("bookingcom", "globe", "Booking.com", "Last synced 4 minutes ago · 3 bookings imported", tagged("Connected", "teal")),
          row("google", "globe", "Google Calendar", "Personal · blocks nights you mark busy", tagged("Connected", "teal")),
        ],
        { title: "Connected" },
      ),
      rows(
        [
          row("airbnb", "globe", "Airbnb", "Paste the iCal link from your Airbnb calendar", { kind: "dialog", label: "Connect", tone: "primary", dialog: connect("Airbnb") }),
          row("agoda", "globe", "Agoda", "Paste the iCal link", { kind: "dialog", label: "Connect", tone: "primary", dialog: connect("Agoda") }),
          row("other", "globe", "Other site (iCal link)", "Any site that gives an .ics link", { kind: "dialog", label: "Connect", tone: "primary", dialog: connect("Other site") }),
        ],
        { title: "Add a calendar" },
      ),
      fields([field("exportLink", "Export link", "stayverz.com/ical/sea-pearl-2br.ics", { span: 2, readOnly: true })], {
        title: "Your Stayverz calendar link",
        description: "Paste this into the other site so it blocks nights booked here.",
      }),
      banner("Imported bookings show in grey on your calendar. You cannot change them here."),
    ],
    form: null,
  };
}

/** Sample screens for messages, earnings, account and calendar sub-pages. */
export function morePage(path: readonly string[], query: Record<string, string>): PageView | null {
  const key = path.join("/");
  switch (key) {
    case "messages/auto-reply":
      return autoReplyPage();
    case "messages/quote":
      return quotationPage();
    case "earnings":
      return earningsPage();
    case "earnings/payout-methods/new":
      return addPayoutPage();
    case "earnings/tax":
      return taxPage();
    case "earnings/performance":
      return performancePage(query);
    case "account":
      return accountPage();
    case "account/reviews":
      return reviewsPage(query);
    case "account/notifications":
      return notificationsSettingsPage();
    case "account/team":
      return teamPage();
    case "account/profile":
      return profilePage();
    case "account/invite":
      return invitePage();
    case "account/security":
      return securityPage();
    case "calendar/nights":
      return editNightsPage(query);
    case "calendar/sync":
      return syncPage(query);
    default:
      return null;
  }
}
