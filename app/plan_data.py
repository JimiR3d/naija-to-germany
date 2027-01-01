"""The general plan: steps by stage, documents, questions. Every line is either an official rule (content/official.json)
or a member report, and says which. Checked 26 Dec 2026."""

# (stage number, label in the set-up, short label)
STAGES = [
    ("I don’t have admission yet", "Getting admission"),
    ("I have admission but I’m not on the waiting list", "Joining the waiting list"),
    ("I’m on the consulate’s waiting list", "On the waiting list"),
    ("The consulate asked me to edit and submit", "Editing and submitting"),
    ("I’ve submitted, or I have an appointment", "Getting ready for the appointment"),
    ("I have my visa", "Getting ready to travel"),
]

# id, title, how. Ids are saved on people's phones: never reuse or rename one.
STEPS = [
    ("Get admission", "Before anything else", [
        ("a1", "Check your passport.", "It must be issued in the last 10 years, be valid for at least 6 more months and have 2 free pages. If it runs out soon after you land, renew it now, because that is slow."),
        ("a2", "Apply to your universities.", "Winter semester is the bigger intake and most deadlines are months earlier. Check the date on each university’s own page."),
        ("a3", "Collect your school papers.", "Primary, secondary, WAEC or NECO, degree and transcript. Ask your university for the official transcript early, because it can take weeks."),
        ("a4", "Compare the names on every paper.", "Your name and date of birth should match everywhere. If they don’t, plan an affidavit now."),
    ]),
    ("Join the waiting list", "As soon as you have admission", [
        ("b1", "Open a blocked account.", "The consulate wants €992 a month for up to one year, so €11,904. Members say the portal asks for the blocked account confirmation or the opening confirmation before you can join the list."),
        ("b2", "Register on the Consular Services Portal.", "Fill in the form and upload your documents at digital.diplo.de. Members say your place in the queue is the day you submit and join the waiting list, not the day you open the account, so don’t wait until everything is perfect."),
        ("b3", "Write down the day you joined the waiting list.", "Add it under Your details and this app will compare it with where the queue is."),
        ("b4", "Never pay for a faster date.", "Members say agents can’t move anyone up the list. Copied admin accounts in the groups ask for money."),
    ]),
    ("While you wait", "Often more than a year", [
        ("c1", "Log in when the portal writes to you.", "Members say it sends a reminder every month and deletes registrations that nobody confirms. Never press Discard or Delete."),
        ("c2", "Check your email and spam folder every day.", "The message asking you to edit and submit comes by email."),
        ("c3", "Ask your university to move your start date if you need to.", "Admission letters run out while people wait. You need a current letter at the appointment."),
        ("c4", "Get your birth certificate papers.", "Born on or after 15 December 1992: an NPC birth certificate. Born before that: a certified copy of the first local registration, a declaration of age by a parent or head of the family, and a copy of their ID with the signature."),
        ("c5", "Get an affidavit if your names differ.", "One sworn page that lists every version of your name and says which one is right."),
        ("c6", "Get the original WAEC or NECO certificate.", "Members report refusals after bringing a printed online certificate."),
        ("c7", "Practise for the written test.", "It is on your bachelor’s subject. A few cards a day is enough."),
    ]),
    ("When the email comes", "Members say about 30 days, sometimes fewer", [
        ("d1", "Look up your real deadline in the portal today.", "Members usually report about 30 days, but one had 13. The date in your portal is the one that counts."),
        ("d2", "Change the travel dates and old answers.", "Your form may still show last year’s dates."),
        ("d3", "Replace the old documents.", "Passport, admission letter, blocked account confirmation, CV and motivation letter should all be current. Members say you can’t delete an old upload, only add a newer one."),
        ("d4", "Show that your first year of tuition is paid.", "Only if your university charges tuition. Bring the payment proof and the university’s confirmation that it arrived."),
        ("d5", "Pay the VFS service fee, then submit.", "Members say it’s about ₦55,000, paid online. Upload the receipt in the portal, then submit. Some waited days for VFS to confirm the payment, so don’t leave it to the last day. The visa fee is separate, and you pay it at the appointment."),
    ]),
    ("Before the appointment", "The last weeks", [
        ("e1", "Get your health insurance certificate.", "Check that it is current and covers the date you arrive."),
        ("e2", "Print one A4 copy of everything, in black and white.", "The consulate doesn’t accept colour copies. Don’t staple them, and keep them in the order of the list under Papers."),
        ("e3", "Put every original in the same order.", "The consulate doesn’t accept incomplete or unsorted applications."),
        ("e4", "Take your photo.", "You need one biometric photo. Don’t buy a courier envelope for VFS: members say it doesn’t accept yours and sells you its own, for about ₦22,000 to ₦24,000. Bring your own only if your appointment is at the consulate."),
        ("e5", "Take three mock tests.", "Members report about 9 questions in 5 to 10 minutes. Don’t leave any blank."),
        ("e6", "Learn one course and its lecturer by heart.", "This is one of the most reported questions. Keep a second one ready."),
        ("e7", "Plan for the full day.", "Eat first, arrive early and bring enough money for the visa fee and the courier. Members say to budget ₦150,000 to ₦200,000."),
    ]),
    ("After the visa", "Before you fly and the first weeks", [
        ("f1", "Check the start date on the visa, then book.", "You can’t enter Germany before that date."),
        ("f2", "Find somewhere to stay where you can register.", "Ask for a Wohnungsgeberbestätigung, the landlord’s form. Many short lets don’t give one."),
        ("f3", "Register your address (Anmeldung).", "The law says within 14 days of moving in. Book the slot before you travel if you can."),
        ("f4", "Activate your blocked account and health insurance.", "Both need your new address, and your university needs the insurance to enrol you."),
        ("f5", "Book your residence permit appointment.", "Do it early. The visa only covers the first months."),
    ]),
]

# id, numbers on the consulate's sorting list, name, group (need, maybe, late), note
DOCS = [
    ("form", "1-3", "Application form and two declarations", "late", "The VIDEX form, the section 54 declaration and the data protection form. Sign each one with the place and date. Members say VFS didn’t collect the printed form when it was already in the portal, but it’s still on the consulate’s list, so bring it."),
    ("passport", "4", "Passport", "need", "A copy of the data page and the passport itself. Issued in the last 10 years, valid for 6 more months, 2 free pages."),
    ("permit", "5", "Residence permit for Nigeria", "maybe", "Only if you aren’t Nigerian."),
    ("admission", "6", "Admission letter", "need", "It must be current and show the course, the start date and the language of teaching."),
    ("stk", "7", "Studienkolleg admission", "maybe", "Only if you are going to a Studienkolleg first."),
    ("tuition", "8", "Tuition payment proof", "maybe", "Only if your university charges tuition. Bring proof for the first year and the university’s confirmation that it arrived."),
    ("blocked", "9", "Blocked account confirmation", "need", "It must show the amount paid in and the monthly amount. A transfer receipt isn’t enough. A formal obligation (Verpflichtungserklärung) marked “nachgewiesen” can take its place."),
    ("cv", "10", "CV", "need", "School, training and work, with no unexplained gaps. Put the date on it and sign it."),
    ("motivation", "11", "Motivation letter", "need", "Why this course, why Germany and what you’ll do after. Use your own words, and sign it."),
    ("work", "12", "Proof of work experience", "maybe", "Contracts, employer letters or payslips. Many people also bring their NYSC certificate."),
    ("language", "13", "Language certificate", "maybe", "Only if your course needs one. It can’t be older than one year. Members say IELTS no longer hands out paper results, so you print the form yourself."),
    ("birth", "14a", "Birth certificate", "need", "The portal asks for one that shows your parents’ details. Born on or after 15 December 1992: the NPC certificate. Born earlier, or no NPC certificate: a certified copy of the first local registration, a declaration of age sworn by a parent, and a copy of that parent’s ID with the signature."),
    ("marriage", "14b", "Marriage certificate", "maybe", "Only if you are married."),
    ("affidavit", "14c", "Affidavits", "maybe", "If your name or date of birth differs on any paper, or you changed your name."),
    ("bio", "14d", "Other life documents", "maybe", "For example a baptism certificate or an immunisation card. They can support your birth certificate."),
    ("school", "15", "School results and certificates", "need", "In order of time: primary, secondary, WAEC or NECO, diploma, degree. Bring originals, not online printouts, and don’t laminate them."),
    ("transcript", "16", "Transcript", "need", "For past and current studies. Ask your university for the official one early."),
    ("minor", "17", "Parents’ passports and consent letter", "maybe", "Only if you are under 18."),
    ("originals", "18", "All your originals", "late", "For every copy above, in the same order."),
    ("photo", "19", "Biometric photo", "late", "The list says one. Take it close to the appointment."),
    ("envelope", "20", "Prepaid courier envelope", "late", "It’s on the consulate’s list, but members say VFS doesn’t accept yours and sells you its own, for about ₦22,000 to ₦24,000. Bring one only if your appointment is at the consulate."),
    ("insurance", "", "Health insurance certificate", "late", "It isn’t on the sorting list, but members say the consulate asks for it. Make sure it is current."),
]
GROUPS = [("need", "Everyone needs these", "For each one, bring one A4 black and white copy and the original."),
          ("late", "Close to the appointment", "Nothing to do yet if you are still waiting."),
          ("maybe", "Only if it applies to you", "Leave these if they aren’t about you.")]

# also shown on the timeline page, under the date checker
PASSED = ("The list has passed my date, but I got no email. What should I do?", "Count from the day you joined the waiting list, not the day you opened the account. Search your email and spam folder, then log in to the portal and look for a request there. The emails don’t arrive in exact date order, so a gap of a few days can be normal.\nIf it’s been longer, write to the consulate with the day you joined and your application number, and choose “Consulate General Lagos - Visa and Consular Section” on the form.\nIn June 2026, several members whose dates were skipped wrote in, and they got appointments by the end of the month. They had used the old booking system. Someone reported the same problem on the new portal in December, but not yet how it ended.",
          "https://nigeria.diplo.de/ng-en/service/kontaktformular", "Write to the consulate")

QA = [
    ("Is this an official site?", "No. It is a free, independent guide. The rules come from the consulate’s own pages and the rest comes from what people reported in two Telegram groups, “Nigerian Students and Experts in Germany” and “Study in Germany”. If this app and the consulate disagree, follow the consulate."),
    ("What is the written test like?", "Members say it is about 9 short questions in 5 to 10 minutes, on the basics of your bachelor’s degree. Around 5 are theory and 3 or 4 are small sums. Most people are also asked for one course and the lecturer who taught it."),
    ("What if my degree isn’t in the list?", "Choose Another subject. You get the sums and general questions that people from many courses were asked, and you can change it any time under Your details."),
    ("Can an agent get me an earlier date?", "Members say no. The list goes by registration date. Be careful with anyone who asks for money to move you up."),
    PASSED,
    ("Do I pay VFS before I submit, or at the appointment?", "Both, because there are two fees. Members say you pay the VFS service fee online, about ₦55,000, and upload the receipt before you submit. You pay the visa fee of €75, in naira, at the appointment."),
    ("My names don’t match. Is that a problem?", "It can be. Names and dates of birth should be the same on every paper. An affidavit can explain a name difference, and it is common."),
    ("My passport runs out soon. Should I renew it?", "The rule is at least 6 more months. A visa and residence permit can’t run past the passport, so a longer one saves you a renewal in Germany. Keep the old passport and bring both."),
    ("Can I use the WAEC certificate I printed online?", "Bring the original. Several members say printed online certificates were treated as forged, and a forgery finding is very hard to undo."),
    ("Who can see what I type here?", "What you type stays in this browser. If you choose to sign in, a private copy goes to your account so your other phone can open it, and you can delete it whenever you want."),
]
WATCH = [
    ("The blocked amount may go up", "Germany’s cabinet approved higher student support in August 2026, to start in April 2027. The blocked amount usually follows it. Check the consulate’s page before you pay in."),
    ("You could be called earlier than you expect", "The queue doesn’t move at a steady speed. Keep your documents ready even if your turn looks far away."),
]
TIMELINE = [("Admission and blocked account", "The portal asks for papers from both when you register."), ("Register on the portal", "The day you join the waiting list is your place in the queue."), ("Wait", "Members report from under a year to about two years."),
            ("Edit and submit", "The email comes, you update everything, pay the VFS service fee online and submit."), ("Check and booking link", "The consulate checks your upload, then sends a link."),
            ("Appointment at VFS Lagos", "Originals, a short written test, fingerprints, photo and the visa fee. A few people have an interview at the consulate instead."), ("Decision", "Reports go from a few days to several months.")]
