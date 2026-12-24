# Uchumika Family App

Family budgeting and planning, built on economic principles: monthly budgets proposed by members and approved by the household head, yearly to daily goals (financial and non-financial), meal plans with a cook's log, achievements, reports and scheduled family reviews.

- **Android:** an installable APK, built automatically by GitHub.
- **iPhone and Windows/Mac computers:** the same app as a web app you can add to the home screen or install from the browser.
- **Sign-in:** separate from any other service. The head adds each member's email; they receive an invitation email, set their own password, and sign in with their email as username.
- **Privacy:** what each member can see is enforced by the server (Firestore security rules), not only hidden in the app.

Setup takes about 30 minutes once. A computer makes it easier, but a phone browser works.

---

## Part A — Firebase (the online account system and database), about 10 minutes

Firebase is Google's free service for app sign-in and data. The free "Spark" plan is enough for a family (up to 150 invitation emails a day).

1. **Create the project.** Go to <https://console.firebase.google.com>, sign in with your Google account and press **Create a project**. Name it `uchumika`. You can switch Google Analytics off. Press **Create project**.

2. **Turn on email and password sign-in.**
   - Left menu: **Build › Authentication › Get started**.
   - Tab **Sign-in method** › **Email/Password** › switch on the first option (*Email/Password*) › **Save**.
   - Tab **Templates** › **Password reset** › the pencil icon. This email is the invitation your family members receive. Set:
     - Sender name: `Uchumika Family App`
     - Subject: `You are invited to Uchumika Family App – set your password`
     - Message (if the box can be edited):
       `Hello, you have been invited to your family's Uchumika app. Your username is %EMAIL%. Click the link to choose your password: %LINK%  Then open the Uchumika app and sign in.`
   - **Save**.

3. **Create the database.**
   - Left menu: **Build › Firestore Database › Create database**.
   - Location: choose the one closest to you (for Tanzania, `africa-south1 (Johannesburg)` if offered, otherwise `europe-west1`). The location cannot be changed later.
   - Choose **Start in production mode** › **Create**.
   - Open the **Rules** tab, delete everything there, paste the whole content of the file **`firestore.rules`** from this project, and press **Publish**.

4. **Get your app settings.**
   - Click the gear icon (top left) › **Project settings** › **General**. Under *Your apps*, press the web icon **`</>`**.
   - App nickname: `Uchumika`. Do not tick Firebase Hosting. Press **Register app**.
   - Firebase shows a block of code with `const firebaseConfig = { apiKey: ..., ... }`. Keep this page open. You will paste those values in step 7.

## Part B — GitHub (builds the APK and hosts the web version), about 15 minutes

5. **Create a free GitHub account** at <https://github.com/signup> if you don't have one.

6. **Create the repository and upload the project.**
   - Press **+ › New repository**. Name: `UchumikaAPK`. Choose **Public** (needed for the free web version; your family's data is in Firebase, not in this code). Tick *Add a README file*. Press **Create repository**.
   - Press **Add file › Upload files**. Unzip `Uchumika-project.zip` on your computer and drag **everything inside the `uchumika-app` folder** into the page, including the folders `src`, `www`, `assets` and `.github`. Press **Commit changes**.
   - The `.github` folder is hidden on some computers. Check that the repository now shows `.github/workflows/build.yml`. If it doesn't, press **Add file › Create new file**, type the name `.github/workflows/build.yml`, paste the content of that file from the zip, and commit.

7. **Paste your Firebase settings.** In the repository, open `src/firebase-config.js`, press the pencil (Edit) icon, and replace the six example values with the ones Firebase showed you in step 4 (`apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`). Press **Commit changes**.

8. **Turn on the web version.** In the repository: **Settings › Pages** › *Build and deployment* › Source: **GitHub Actions**.

9. **Build.** Open the **Actions** tab. The *Build Uchumika* workflow runs automatically after every change (8–12 minutes). If it was not started, open it and press **Run workflow**. A green tick means success.

## Part C — Install

10. **Android (APK).** On the Android phone, open your repository page in the browser › **Releases** (right side) › the newest *Uchumika build* › tap **Uchumika.apk**. Open the downloaded file. If Android asks, allow your browser to *install unknown apps*. If Play Protect warns that the app is unknown, choose **Install anyway**. The app is yours and is not on the Play Store.

11. **iPhone.** In Safari open `https://economistlushiku.github.io/UchumikaAPK/` › Share button › **Add to Home Screen**.

12. **Windows or Mac computer.** In Chrome or Edge open the same address › click the *Install* icon at the right end of the address bar (or menu › *Apps › Install Uchumika*). It opens in its own window like a normal program.

## Part D — First use

13. Open the app and tap **New household head? Create a family**. Enter the family name, your name and position, the currency, your email and a password. You are the household head.
14. Go to **Family › Add member**. Enter each person's name, position and email, choose which sections they can open, and leave **Send invitation email now** ticked.
15. Each person receives the invitation email (ask them to check the spam folder), sets a password, installs the app and signs in with their email and that password.
16. Children without email: add them without an email. Use **Act as** to record their spending or ticks for them.
17. Set the family review day under **Family › Change schedule & settings**.


## What's new in 2.9.6
- If the Firebase security rules are older than version 2.8, the household head sees a card on Home (and on the Debts page) with the steps and a **Copy the rules** button (also in Settings). Saving debts then explains that the rules must be published.

## What's new in 2.9.5
- The Budget tab no longer carries unspent money forward; each month shows its own entries, with repeating items marked (“repeating, entered in …”) and others marked “this month only”. Unspent money per item is shown in Reports (money insights and PDF).
- Simpler personal entries: one “Whose money paid?” choice (family money, my own money, or a family budget item); fields that only matter for the family are hidden in personal spaces.
- “!” marks next to entry boxes and main buttons explain what each one does (English and Kiswahili).

## What's new in 2.9.4
- Giving is paid from the budget's income: planned giving lowers the budget balance, and money given lowers what is left of the income received. The Giving tab shows planned and received income from the Budget tab.
- Activity budgets (for example paying someone to do a task) are part of planned spending; payments lower the money left. Each activity shows its budget, what was paid and what is left or still owed.
- Home, family report and money insights / PDF include giving and paid help.

## What's new in 2.9.3
- Giving and contributions can be planned as a fixed amount, a percentage of total income, or a percentage of one income or budget item (e.g. tithe = 10% of income). The amount updates itself while the month is being planned.

## What's new in 2.9.2
- **Unspent budget carries forward**: what is left on an item at the end of a month is added to the same item next month, and keeps accumulating into the next year.
- **Move money between budget items** (Budget › ⇄ Move money): *transfer* (permanent) or *borrow* (listed under Debts until it is returned from another item). Members' moves in the family budget need the household head's approval.
- **Reports** list all transfers and borrowings and show under-budgeted items (needed money from others) and over-budgeted items (gave money away or left money unspent), with suggestions.

## What's new in version 2

- **⚙️ Settings** (gear icon): language (English / Kiswahili), colour and light/dark look, phone reminders, account. Heads also set the family review routine (daily; weekly with day; monthly with date; quarterly with month, date and time), currency, extra stock categories, and — head only — an **assistant household head** who can do everything on the head's behalf.
- **Family and personal** budgets and goals, and reports in two parts: *My report* and *Family report* (plus any single member, if allowed).
- **Approvals** tab: every budget line, goal, activity, meal, over-budget purchase and stock request is approved or rejected one by one.
- **Goal hierarchy**: yearly → quarterly → monthly → weekly → daily goals, each with a start, an end date and indicators (number, statement or tick). **Activities** under each goal have their own recording schedule (every day, a weekday, selected weekdays, a date, selected dates, or once) and are recorded by tick, number or statement. Heads give each goal a review score (%) at the family review.
- **Responsibility**: heads can change who is responsible for an activity; members can ask someone to cover a task for a period, and the other person must accept.
- **Inactive members** (e.g. young children without phones): assigned tasks; the heads record for them.
- **Giving** tab: tithe, offerings, church contributions, weddings, send-offs, funerals, other social contributions and contingencies, budgeted per member.
- **Over-budget control**: purchases above the remaining budget, or outside the plan, wait for approval before they count (and can push a line negative once approved). Meal-plan deviations only need a reason.
- **Home stock** with separate categories (food, medicine, clothing, school items, cleaning, toiletries, fuel, kitchen, your own categories), units for weight, volume and count, low-stock alerts to chosen members, medicine owner / in-use vs emergency / expiry warnings, requests for missing items, a shopping list, and automatic deduction when the cook records what was used.
- **Chat**: a family chat and private one-to-one chats (text and emoji only). Private chats are readable only by the two people in them.
- **"Other"** in any list asks you to describe it.
- **Stock sources**: already at home, gift, bought, paid by someone outside the family, and (for medicines) insurance with an optional co-payment.
- **Version 2.6 — simpler and phase-based**: in the planning phase only Add / Suggest buttons show; in the execution phase only Record, Log and Ask buttons show. Secondary actions sit in a ⋯ menu.
- **Income and spending are separate**, with more categories. Spending items have a type (need, want, saving) and who pays; income items have who earns.
- **Personal budgets are funded** from the family budget (an allowance line in the family budget) and/or the member's own efforts (Budget › Personal › Funding).
- **Goals have no levels**: set a goal with a deadline, then add sub-goals and activities under it.
- **Reports** show charts (income and spending by month, where the money went) and **export CSV data** by day, month or year (Reports › Export data).
- **Works offline**: every entry is saved on the device first, survives closing the app or switching the phone off, and syncs automatically when the internet returns. A banner shows when you are offline and how many changes are waiting.
- **One email, several families**: a person can belong to several families and switch between them (⇄ button). Each family has its own family password, asked when that family has not been opened on the device for more than 24 hours. Forgot it? Confirm with your sign-in password and choose a new one.
- **Delete my account** (any member, ⚙️ Settings › Account) — required by Google Play. Privacy policy: `www/privacy.html`; account deletion page: `www/delete-account.html`.
- **Google Play bundle**: every build also produces `Uchumika-unsigned.aab`, which is signed with the upload key (kept outside this repository) before uploading to Play Console.
- **Delete family** (household head, in ⚙️ Settings): removes the family, its member list and emails, plans, records, stock and family chat. Every member's sign-in stays and becomes free to join or create another family. A new head who adds an email that already has an Uchumika sign-in sends an invitation the person accepts after signing in.

## How the app works

- **Planning phase:** members suggest budget lines, goals and meals for the month. The head approves or rejects each one and can limit any item with **Who can see**.
- **Execution phase:** the head presses **Approve plan & start execution**. Members log spending (with a reason whenever they did not follow the plan), tick achievements, and the cook logs each meal (with a reason when the plan was not followed).
- **Achievements:** view by day, week, month, quarter or year.
- **Reports:** budget against actual spending, spending by member, deviations with reasons, goal achievement and meal-plan adherence, plus the record of each family review.
- **Economic checks in the budget:** balanced budget or deficit, savings rate, needs / wants / savings against the 50 / 30 / 20 guide, emergency fund and opportunity cost prompts.

## Updating the app

Any change committed to the repository rebuilds the APK and web version automatically. Install the newest APK from **Releases** over the old one; the data stays, because it lives in Firebase.

## Notes

- The APK is a *debug-signed* build, which is fine for installing on your family's phones. Publishing on Google Play needs a signed release build and a Google Play developer account.
- Removing a member in **Family** ends their access immediately. Their sign-in still exists in Firebase (**Authentication › Users**) and can be deleted there if you want.
- To use a different email for a person, remove them and add them again with the new email.
- The free Firebase plan includes 50,000 database reads a day, far more than a family uses.

## Files

| File | Purpose |
|---|---|
| `src/app.js` | The app |
| `src/firebase-config.js` | Your Firebase settings (step 7) |
| `firestore.rules` | Security rules to paste into Firebase (step 3) |
| `www/` | Page, styles, icons, offline support |
| `.github/workflows/build.yml` | Builds the APK and web version on GitHub |
| `capacitor.config.json` | Android app settings (name, ID) |

## What's new in 2.9.1
- Funding a personal budget from the family can repeat every month until December.
- A personal spending item can say where its money comes from: the person's own purse, or an item already in the family budget (for example the family's "School fees" shared out to each child). Spending recorded against it is charged to that family item, and the family item shows how it is shared out.

## What's new in 2.9
- **Debts button in Budget** opens a Debts page with *We owe* and *Owed to us*: plan repayments and expected pay-backs in the planning phase; repay, receive money back and lend money in the execution phase. Part payments stay listed until settled.
- **Spent on someone outside the family**, with or without refund (refundable amounts go to *Owed to us*). Names of lenders, borrowers and helpers can be picked from a list instead of typed again.
- **Money insights** in Reports: filters (period, whose, type, category, unplanned), money in and out, leaks, highest spending and cost-cutting suggestions.
- **PDF reports**: the filtered view, a full family report for review meetings (with points to discuss and suggestions for each member, plus the head's notes), and each person's own report.
- Member titles: one "Child" title; the household head can add or remove titles with + and −.

## What's new in 2.8
- **Private personal spaces.** A person's personal budget, giving, goals, meals and stock are stored in `families/{fid}/priv` and only they can read them — not even the heads. The heads see only the allowance they give from the family budget. **Publish the new `firestore.rules`** (Firebase console › Firestore › Rules) for this to work; until then personal records stay shared as before.
- **Spaces per member.** In Family › Edit member, the head chooses for Budget, Giving, Goals, Meals and Stock: no access, family space, personal space or both. House help get private personal spaces by default.
- **Activities:** a budget can be set when planning (added to the family or personal budget for each month until December). When recording, say whether the person responsible did it, someone outside the family helped for free, or someone was paid (paid now, or owed).
- **Spending paid by someone outside the family**, optionally as a loan; **income that is a loan**; **Debts** list with partial payments until settled, and old debts.
- **Meals:** cooked or bought; per-person budgets and guests paid for; reflected in family or personal balances.
- **+ / − on lists** (categories, meals, units): family changes need the household head's approval, personal ones apply at once.

## Windows app (from 2.7.1)
Built the same way as Uchumika Simulation: `windows/build.sh` bundles node.exe, a small local server (`windows/launcher.js`) and the same web app the phones use, and makes `Uchumika-Setup.exe` and `Uchumika-Portable.exe` with NSIS. The app opens in its own Microsoft Edge (or Chrome) window at http://localhost:8095, signs in to the same Firebase project, and a small "Next activities" window (`www/desk.html`) shows the next three activities and pops up the reminders.

## What's new in 2.7
- Goals, sub-goals and activities: a **Repeats** tick. When ticked, choose daily (time), weekly (days + time), monthly (dates + time) or yearly (months + dates + time). Not ticked = one date and time.
- Goals follow their own deadlines, not the monthly budget phase.
- Budget planning is in monthly lump sums. A **Repeat every month until December** tick copies an income or spending line to the later months; editing a later month can also change all the months after it.
- Execution records only real events with date, time and "what exactly" (e.g. Utilities → electricity 20,000, cooking gas 30,000).
- Savings have their own **Add saving** (planning) and **Record saving** (execution) buttons; spending keeps Need / Want.
- **Next 3 activities** on the Home tab, the Android home-screen widget, and a small Windows desktop panel (tray icon).
- Reminders 1 day, 12 hours and 1 hour before (any or all), on the phone and on Windows.
