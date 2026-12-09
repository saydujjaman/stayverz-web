import "server-only";

import type { PageView } from "@/types/page";
import {
  amount,
  back,
  banner,
  choice,
  chips,
  field,
  fields,
  go,
  line,
  link,
  money,
  option,
  options,
  quote,
  row,
  rows,
  segments,
  submit,
  suggestion,
  tag,
  tagged,
  toggle,
} from "./page-kit";

const LIST = "/host/reservations";
const detail = (id: string) => `${LIST}/${id}`;

function reservationsList(query: Record<string, string>): PageView {
  const tab = query.tab === "past" ? "past" : query.tab === "staying" ? "staying" : query.tab === "cancelled" ? "cancelled" : "upcoming";
  const tabs = segments(
    [
      { label: "Upcoming · 5", href: LIST },
      { label: "Staying now · 1", href: `${LIST}?tab=staying` },
      { label: "Past", href: `${LIST}?tab=past` },
      { label: "Cancelled", href: `${LIST}?tab=cancelled` },
    ],
    tab === "upcoming" ? LIST : `${LIST}?tab=${tab}`,
  );

  if (tab === "past") {
    return {
      back: null,
      eyebrow: null,
      title: "Reservations",
      subtitle: "Every booking across your places.",
      headerAction: null,
      assistant: suggestion("res_review_tonmoy", "Review Tonmoy this week", "He left 5 days ago. Reviews in the first week are 3 times more likely to get one back.", [
        { label: "Write review", href: `${detail("res_tonmoy")}/review` },
        { label: "Later" },
      ]),
      blocks: [
        tabs,
        rows([
          row("mahmud", "guests", "Mahmud Hasan · 1 guest", "17 – 18 Dec · Hill house · did not check in", { kind: "tag-link", tag: tag("Check-in missed", "warning"), link: link("Mark no-show", `${detail("res_mahmud")}/no-show`) }),
          row("tonmoy", "guests", "Tonmoy Ahmed · 3 guests", "10 – 13 Dec · Sea-view flat · BDT 19,500", { kind: "links", links: [link("Write review", `${detail("res_tonmoy")}/review`), link("Report damage", `${detail("res_tonmoy")}/damage`)] }),
          row("mitu", "guests", "Mitu Das · 2 guests", "5 – 8 Dec · Sea-view flat · BDT 19,500", tagged("Reviewed", "teal")),
          row("imranh", "guests", "Imran Hossain · 2 guests", "14 – 16 Nov · Sea-view flat · BDT 13,000", tagged("Reviewed", "teal")),
        ]),
        banner("Write a review within 14 days of check-out. Report damage within 14 days. Mark a no-show within 24 hours of check-in."),
      ],
      form: null,
    };
  }

  const staying = row("rahim_now", "guests", "Rahim Uddin · 4 guests", "18–21 Dec · Hill house · BDT 33,600", tagged("Staying now", "teal"), { href: detail("res_rahim") });
  const upcoming = [
    row("sadia", "guests", "Sadia Rahman · 2 guests", "18–20 Dec · Sea-view flat · BDT 13,000", tagged("Arriving today", "primary"), { href: detail("res_sadia") }),
    row("rahim", "guests", "Rahim Uddin · 4 guests", "18–21 Dec · Hill house · BDT 33,600", tagged("Confirmed", "teal"), { href: detail("res_rahim") }),
    row("tania", "guests", "Tania Akter · 3 guests", "22–24 Dec · Sea-view flat · BDT 13,000", tagged("Confirmed", "teal"), { href: detail("res_tania") }),
    row("imran", "guests", "Imran Kabir · 2 guests", "2–16 Jan · Sea-view flat · BDT 85,500", tagged("Request · 18 h left", "primary"), { href: detail("res_imran") }),
    row("joy", "guests", "Joy Chakma · 4 guests", "27–30 Dec · Sea-view flat · BDT 19,500", tagged("Confirmed", "teal"), { href: `${detail("res_joy")}/date-change` }),
  ];

  return {
    back: null,
    eyebrow: null,
    title: "Reservations",
    subtitle: "Every booking across your places.",
    headerAction: null,
    assistant: suggestion("res_imran_waiting", "Imran is waiting for you", "He wants 14 nights in January. Long stays like this pay BDT 85,500. Answer within 18 hours.", [
      { label: "Open request", href: detail("res_imran") },
      { label: "Message Imran", href: "/host/messages?thread=thr_imran" },
    ]),
    blocks: [
      tabs,
      tab === "cancelled"
        ? banner("No cancelled bookings in the last 12 months.")
        : rows(tab === "staying" ? [staying] : upcoming),
    ],
    form: null,
  };
}

function taniaDetail(): PageView {
  return {
    back: link("Reservations", LIST),
    eyebrow: { text: "Confirmed", tone: "primary" },
    title: "Tania Akter · 22 – 24 Dec",
    subtitle: "Sea-view flat · 2 nights · 3 guests (2 adults, 1 child) · Booking SV-48390",
    headerAction: null,
    assistant: suggestion("res_tania_child", "Tania is coming with a child", "Send the cot and the beach-safety tips 1 day before. I can do it for you.", [
      { label: "Send tomorrow" },
      { label: "No thanks" },
    ]),
    blocks: [
      rows(
        [
          row("guest", "guests", "Tania Akter", "NID verified · 4 stays · 4.9 from hosts", go("Message", "/host/messages?thread=thr_tania")),
          row("arrival", "clock", "Arrives around 3:00 pm", "Coming by bus from Dhaka", tagged("Check-in Tue 22 Dec", "teal")),
        ],
        { title: "Guest" },
      ),
      money(
        [line("BDT 6,500 × 2 nights (Tue, Wed)", 13000), line("Stayverz host fee (3%)", -390), line("You get", 12610, "default", true)],
        { title: "Money" },
      ),
      banner("Paid by bKash. Your payout is sent after midnight on 22 Dec."),
      rows([row("policy", "shield", "Moderate", "Full refund until 19 Dec, then 50%", { kind: "none" })], { title: "Policy" }),
    ],
    form: {
      id: "reservation.detail",
      buttons: [back("Cancel booking", `${detail("res_tania")}/cancel`, "danger-outline"), back("Message Tania", "/host/messages?thread=thr_tania", "primary")],
    },
  };
}

function simpleDetail(id: string, guest: string, dates: string, listingTitle: string, nightsLabel: string, total: number, fee: number, eyebrow: string): PageView {
  return {
    back: link("Reservations", LIST),
    eyebrow: { text: eyebrow, tone: "primary" },
    title: `${guest} · ${dates}`,
    subtitle: `${listingTitle} · ${nightsLabel}`,
    headerAction: null,
    assistant: null,
    blocks: [
      rows([row("guest", "guests", guest, "NID verified", go("Message", "/host/messages"))], { title: "Guest" }),
      money([line(nightsLabel, total), line("Stayverz host fee (3%)", -fee), line("You get", total - fee, "default", true)], { title: "Money" }),
    ],
    form: { id: "reservation.detail", buttons: [back("Cancel booking", `${detail(id)}/cancel`, "danger-outline"), back(`Message ${guest.split(" ")[0]}`, "/host/messages", "primary")] },
  };
}

function imranRequest(): PageView {
  return {
    back: link("Today", "/host/dashboard"),
    eyebrow: { text: "Request · answer within 18 hours", tone: "primary" },
    title: "Imran wants to book 2 – 16 Jan",
    subtitle: "Sea-view flat · 14 nights · 2 guests · BDT 85,500 total",
    headerAction: null,
    assistant: suggestion("res_imran_fit", "Imran looks like a good fit", "Verified, good reviews, and all 14 nights are open. I can reply that the Wi-Fi is 40 Mbps.", [
      { label: "Reply for me", href: "/host/messages?thread=thr_imran" },
      { label: "Not now" },
    ]),
    blocks: [
      rows(
        [
          row("imran", "guests", "Imran Kabir", "NID verified · joined 2024 · 3 stays", tagged("4.8 from hosts", "teal")),
          row("said", "star", "What hosts said", "\"Left the flat clean. Easy to talk to.\" · Host in Sylhet", { kind: "none" }),
        ],
        { title: "About Imran" },
      ),
      quote("Assalamu alaikum. I am coming with my wife for 2 weeks of office work in Cox's Bazar. Is the Wi-Fi good for video calls?", "Sent 6 hours ago", { title: "His message" }),
      money(
        [
          line("10 nights × BDT 6,500 (Sat–Wed)", 65000),
          line("4 nights × BDT 7,500 (Thu–Fri)", 30000),
          line("Weekly stay discount (10%)", -9500, "success"),
          line("Stayverz host fee (3%)", -2565),
          line("You get", 82935, "default", true),
        ],
        { title: "Money" },
      ),
      banner("If you do not answer in 18 hours, the request ends and the guest is not charged.", "warning"),
    ],
    form: {
      id: "reservation.request",
      buttons: [back("Decline", `${detail("res_imran")}/decline`, "danger-outline"), back("Message", "/host/messages?thread=thr_imran", "outline"), submit("Accept request", "accept")],
    },
  };
}

function declinePage(): PageView {
  return {
    back: link("Imran's request", detail("res_imran")),
    eyebrow: null,
    title: "Decline Imran's request?",
    subtitle: "He will not be charged. Tell him why so he can find another place.",
    headerAction: null,
    assistant: suggestion("res_offer_dates", "Offer other dates", "18 – 31 Jan is open. Guests who get other dates book 1 in 3 times.", [{ label: "Add to message" }, { label: "No" }]),
    blocks: [
      options(
        "reason",
        "dates",
        [
          option("dates", "Dates are not free", "Booked on another site"),
          option("fit", "Not a good fit for my place", "Group size, rules or needs"),
          option("away", "I am not hosting then", "Repairs or family use"),
          option("other", "Something else", "Tell us in a few words"),
        ],
        { title: "Reason (only Stayverz sees this)" },
      ),
      fields([field("message", "Optional", "Sorry, I cannot host on these dates. 18 – 31 Jan is free if that works.", { span: 2 })], { title: "Message to Imran" }),
      rows([row("block", "calendar", "Block 2 – 16 Jan on your calendar", "So nobody else books it by mistake", toggle("blockDates", true))]),
    ],
    form: { id: "reservation.decline", buttons: [back("Back", detail("res_imran")), submit("Decline request", "decline")] },
  };
}

function cancelPage(): PageView {
  return {
    back: link("Tania Akter · 22 – 24 Dec", detail("res_tania")),
    eyebrow: { text: "Booking SV-48390 · starts in 4 days", tone: "danger" },
    title: "Cancel Tania's booking?",
    subtitle: "Only cancel if you really cannot host. Tania has already planned her trip.",
    headerAction: null,
    assistant: suggestion("res_cohost", "Can a co-host help instead?", "If you cannot be there, a co-host can check Tania in. That avoids the fee and the note.", [
      { label: "Add a co-host", href: "/host/account/team" },
      { label: "Continue" },
    ]),
    blocks: [
      rows(
        [
          row("refund", "wallet", "Tania gets a full refund", "BDT 13,000 back to her bKash in 3–5 days", amount(13000)),
          row("fee", "warning", "Cancellation fee for you", "Taken from your next payout", amount(-1500, "danger")),
          row("note", "star", "Note on your listing", "\"Cancelled by host\" shows on your listing for 1 year", { kind: "none" }),
          row("blocked", "calendar", "Dates stay blocked", "22 – 24 Dec cannot be booked by anyone else", { kind: "none" }),
        ],
        { title: "What happens" },
      ),
      options(
        "reason",
        "repair",
        [
          option("repair", "Repair or emergency at the property", "We may waive the fee if you upload proof"),
          option("double", "Double booking on another site", "Fee applies"),
          option("wrong", "Price or dates were wrong", "Fee applies"),
          option("other", "Something else", "Fee applies"),
        ],
        { title: "Why are you cancelling?" },
      ),
      banner("Upload a photo or document of the repair within 48 hours and our team will check if the BDT 1,500 fee can be waived.", "warning"),
    ],
    form: { id: "reservation.cancel", buttons: [back("Keep booking", detail("res_tania"), "outline"), submit("Cancel booking", "cancel", "danger-outline")] },
  };
}

function dateChangePage(): PageView {
  return {
    back: link("Joy Chakma · 27 – 30 Dec", LIST),
    eyebrow: { text: "Change request · answer within 24 hours", tone: "primary" },
    title: "Joy wants to move her stay by 1 day",
    subtitle: "Sea-view flat · Booking SV-48455",
    headerAction: null,
    assistant: suggestion("res_easy_yes", "Easy yes", "30 Dec is free and the price stays the same. Accepting keeps the booking."),
    blocks: [
      fields(
        [field("now", "Now", "Sun 27 – Wed 30 Dec · 3 nights", { readOnly: true }), field("asked", "Joy asks for", "Mon 28 – Thu 31 Dec · 3 nights", { readOnly: true })],
        { title: "Dates" },
      ),
      money(
        [
          line("Old total · 3 weekday nights", 19500),
          line("New total · 3 weekday nights", 19500),
          line("Difference", 0),
          line("You get after the change", 18915, "default", true),
        ],
        { title: "Price change" },
      ),
      quote("Our bus ticket moved to Monday morning. Sorry for the trouble.", "Sent 1 hour ago", { title: "His message" }),
      banner("30 Dec is free on your calendar. No other booking is affected."),
    ],
    form: { id: "reservation.date-change", buttons: [submit("Decline", "decline", "danger-outline"), submit("Accept change", "accept")] },
  };
}

function noShowPage(): PageView {
  return {
    back: link("Mahmud Hasan · 17 – 18 Dec", `${LIST}?tab=past`),
    eyebrow: { text: "Mark within 24 hours of check-in · 2 hours left", tone: "primary" },
    title: "Mahmud did not arrive?",
    subtitle: "Hill house with garden · check-in was Thu 17 Dec, 2:00 pm · 1 night",
    headerAction: null,
    assistant: suggestion("res_report_mahmud", "Was Mahmud rude on the phone?", "You can report him to our team. It does not change your payout.", [
      { label: "Report Mahmud", href: `${detail("res_mahmud")}/report` },
      { label: "Not now" },
    ]),
    blocks: [
      chips(
        "tried",
        [choice("called", "Called 2 times"), choice("messaged", "Sent a message"), choice("caretaker", "Caretaker waited at the gate"), choice("noReply", "No reply")],
        ["called", "messaged", "caretaker"],
        { title: "Did you try to reach him?" },
      ),
      rows(
        [
          row("paid", "wallet", "You are paid by the Moderate policy", "Check-in day has passed, so you keep the full payout", amount(10864)),
          row("refund", "warning", "Mahmud gets no refund", "He can reply within 24 hours if he did arrive", { kind: "none" }),
          row("nights", "calendar", "No nights to open again", "Rahim arrives tonight, so no night is lost", { kind: "none" }),
        ],
        { title: "What happens" },
      ),
      fields([field("note", "What happened", "Phone was off. Caretaker waited until 9 pm.", { span: 2 })], { title: "Note for our team (optional)" }),
      banner("If Mahmud says he arrived, our team checks messages and caretaker notes before the payout is sent.", "warning"),
    ],
    form: { id: "reservation.no-show", buttons: [back("Back", `${LIST}?tab=past`), submit("Mark as no-show", "no-show")] },
  };
}

function damagePage(): PageView {
  return {
    back: link("Tonmoy Ahmed · 10 – 13 Dec", `${LIST}?tab=past`),
    eyebrow: { text: "9 days left to report · until 27 Dec", tone: "primary" },
    title: "Report damage from Tonmoy's stay",
    subtitle: "Sea-view flat · checked out 13 Dec · Booking SV-47920",
    headerAction: null,
    assistant: suggestion("res_claim_strong", "Your claim looks strong", "You added a before photo and a repair quote. Claims like this are usually approved.", [{ label: "Send claim" }, { label: "Edit" }]),
    blocks: [
      fields(
        [
          field("item", "Item", "Living room glass table"),
          field("amount", "Amount you ask for", "BDT 4,500"),
          field("source", "How you got the amount", "Repair shop quote, Kolatoli"),
          field("what", "What happened", "Top glass cracked. It was fine at check-in."),
        ],
        { title: "What was damaged" },
      ),
      {
        kind: "photos",
        title: "Photos and receipts",
        description: "Add at least 2 photos and the repair quote.",
        action: null,
        addLabel: null,
        items: [
          { id: "crack", label: "Crack close up", src: null, flag: null },
          { id: "table", label: "Whole table", src: null, flag: null },
          { id: "quote", label: "Repair quote", src: null, flag: null },
          { id: "before", label: "Check-in photo, 10 Dec", src: null, flag: tag("Before", "warning") },
        ],
      },
      rows(
        [
          row("step1", "chat", "Tonmoy has 72 hours to reply", "He can pay, offer less, or say no", tagged("Step 1", "neutral")),
          row("step2", "shield", "If he does not agree, Stayverz decides", "Our team checks photos and messages in 5 days", tagged("Step 2", "neutral")),
          row("step3", "wallet", "Money is added to your payout", "Paid by the guest. Not from your earnings", tagged("Step 3", "neutral")),
        ],
        { title: "What happens next" },
      ),
    ],
    form: { id: "reservation.damage", buttons: [submit("Save draft", "draft", "text"), submit("Send claim", "send")] },
  };
}

function reviewPage(): PageView {
  return {
    back: link("Tonmoy Ahmed · 10 – 13 Dec", `${LIST}?tab=past`),
    eyebrow: null,
    title: "How was Tonmoy's stay?",
    subtitle: "Your review helps other hosts. Tonmoy sees it after he reviews you, or in 14 days.",
    headerAction: null,
    assistant: suggestion("res_claim_separate", "Keep the claim separate", "Your public review is fair. The damage is in a private note and the claim, which is right."),
    blocks: [
      {
        kind: "ratings",
        title: "Ratings",
        description: null,
        action: null,
        items: [
          { name: "clean", label: "Kept the place clean", value: 4 },
          { name: "rules", label: "Followed house rules", value: 5 },
          { name: "talk", label: "Easy to talk to", value: 5 },
        ],
        answer: { label: "Would you host him again?", tag: tag("Yes", "teal") },
      },
      chips(
        "wentWell",
        [
          choice("onTime", "On time"),
          choice("quiet", "Quiet"),
          choice("respectful", "Respectful"),
          choice("clear", "Clear messages"),
          choice("tidy", "Left it tidy"),
          choice("checkout", "Followed check-out"),
        ],
        ["onTime", "quiet", "respectful", "clear"],
        { title: "What went well" },
      ),
      fields([field("public", "Other hosts see this", "Tonmoy and his family were lovely guests. On time, quiet and kind to our caretaker. Welcome back any time.", { span: 2 })], { title: "Public review" }),
      fields([field("private", "Only Tonmoy sees this", "A glass table top cracked. I have sent a claim separately.", { span: 2 })], { title: "Private note to Tonmoy" }),
    ],
    form: { id: "reservation.review", buttons: [back("Later", `${LIST}?tab=past`), submit("Post review", "post")] },
  };
}

function reportPage(): PageView {
  return {
    back: link("Mahmud Hasan · 17 – 18 Dec", `${detail("res_mahmud")}/no-show`),
    eyebrow: null,
    title: "Report a problem with Mahmud",
    subtitle: "Only our Trust and Safety team sees this. Mahmud is not shown this report.",
    headerAction: null,
    assistant: suggestion("res_reply_24", "We reply within 24 hours", "Your no-show payout is not affected by this report."),
    blocks: [
      banner("If someone is in danger, call 999 first, then report here.", "error"),
      options(
        "what",
        "rude",
        [
          option("rules", "Did not follow house rules", "Party, smoking, extra guests"),
          option("rude", "Rude or threatening", "Messages or in person"),
          option("outside", "Asked to pay outside Stayverz", "bKash or cash off the app"),
          option("fake", "Fake profile or ID", "Name or photo does not match"),
        ],
        { title: "What happened?" },
      ),
      fields(
        [
          field("details", "Tell us what happened", "He sent angry messages after I marked the no-show and threatened a bad review.", { multiline: true }),
          field("when", "When", "18 Dec, 11:40 am"),
        ],
        { title: "Details" },
      ),
      rows(
        [
          row("messages", "chat", "Messages are added automatically", "4 messages from 18 Dec", tagged("Added", "teal")),
          row("upload", "upload", "Add screenshots or photos", "Optional", { kind: "none" }),
        ],
        { title: "Proof" },
      ),
      rows([row("block", "lock", "Block Mahmud from booking my places", "You can undo this later", toggle("blockGuest", true))]),
    ],
    form: { id: "reservation.report", buttons: [back("Cancel", `${detail("res_mahmud")}/no-show`), submit("Send report", "send")] },
  };
}

/** Sample reservation screens (handoff 05.1–05.11). */
export function reservationPage(path: readonly string[], query: Record<string, string>): PageView | null {
  const [, id, action] = path;
  if (!id) return reservationsList(query);
  if (!action) {
    switch (id) {
      case "res_tania":
        return taniaDetail();
      case "res_imran":
        return imranRequest();
      case "res_sadia":
        return simpleDetail("res_sadia", "Sadia Rahman", "18 – 20 Dec", "Sea-view flat", "BDT 6,500 × 2 nights", 13000, 390, "Arriving today");
      case "res_rahim":
        return simpleDetail("res_rahim", "Rahim Uddin", "18 – 21 Dec", "Hill house", "BDT 11,200 × 3 nights", 33600, 1008, "Staying now");
      default:
        return null;
    }
  }
  if (id === "res_imran" && action === "decline") return declinePage();
  if (id === "res_tania" && action === "cancel") return cancelPage();
  if (id === "res_joy" && action === "date-change") return dateChangePage();
  if (id === "res_mahmud" && action === "no-show") return noShowPage();
  if (id === "res_mahmud" && action === "report") return reportPage();
  if (id === "res_tonmoy" && action === "damage") return damagePage();
  if (id === "res_tonmoy" && action === "review") return reviewPage();
  return null;
}
