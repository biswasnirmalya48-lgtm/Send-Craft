# SendCraft — Gmail Mail Merge

**Live app:** https://send-craft.vercel.app

SendCraft is a pure client-side Gmail mail merge web application built with React, TypeScript, and Vite. Upload an Excel or CSV contact sheet, choose a campaign purpose or upload your own draft email, preview every personalized message live, and send directly from your signed-in Gmail account—no backend server or paid AI APIs required.

## Features

- **Excel & CSV Contact Import (Up to 50,000 Recipients):** Upload `.xlsx`, `.xls`, or `.csv` files (or paste contacts directly) with automatic column detection, email validation, and duplicate removal.
- **Professor Research Outreach Mode:** Built-in academic outreach preset tailored for 1st-year B.Tech CSE-AIML students at IEM Kolkata approaching faculty for remote research, paper publishing, and potential in-person follow-up. Automatically maps `Faculty Name`, `Email`, `Rank`, and `Department` columns into `{{salutation}}`, `{{rank}}`, and `{{department}}` without duplicate titles (e.g., avoids `Professor Dr.`). Includes a downloadable Faculty `.xlsx` template and sample data.
- **Upload Your Own Draft Email:** Import `.eml`, `.txt`, `.docx`, `.html`, or `.md` drafts—subjects and common placeholders like `[Name]`, `[Faculty Name]`, `[Rank]`, and `[Department]` are automatically mapped to your sheet columns.
- **9 Campaign Purpose Presets:** Product Launch, Event Invitation, Client Follow-Up, Newsletter, Partnership Outreach, Special Offer, Feedback Request, Professor Research Outreach, and Custom Reason.
- **Live Personalized Preview:** Step through recipients and inspect exact headers and merged email bodies before dispatching.
- **Controlled Batch Dispatch & Reporting:** Send by row range, configure per-email delay, pause/resume/cancel mid-run, track delivery history locally, and export delivery reports as CSV.
- **Client-Side Privacy:** Runs entirely in the browser. Google OAuth tokens (`gmail.send` scope) are kept strictly in memory and never persisted to `localStorage` or external servers.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons
- **Authentication & Mail Delivery:** Firebase Auth (Google Sign-In) + Gmail REST API (`https://www.googleapis.com/auth/gmail.send`)
- **File Parsing:** SheetJS (`xlsx`) for Excel/CSV, Mammoth (`mammoth`) for `.docx` drafts

## Getting Started

### Prerequisites

- Node.js 18+ (or Bun)
- A Firebase project with Google Sign-In enabled and the Gmail API enabled in Google Cloud Console (`firebase-applet-config.json` in the project root)

### Installation & Local Development

```bash
npm install
npm run dev
```

The app starts at `http://localhost:3000`.

### Scripts

```bash
npm run dev       # Start local Vite dev server on port 3000
npm run build     # Build production static bundle into dist/
npm run preview   # Preview the production build locally
npm run lint      # Type-check with TypeScript (tsc --noEmit)
npx tsx --test src/utils/*.test.ts  # Run unit tests
```

## Deploying (e.g., Vercel / Netlify / Static Hosting)

SendCraft builds to a standard static bundle (`dist/`):

1. **Build command:** `npm run build`
2. **Output directory:** `dist`
3. **Authorize your deployed domain for Google Sign-In:**
   - In **Firebase Console → Authentication → Settings → Authorized domains**, add your deployed domain (e.g., `send-craft.vercel.app`).
   - In **Google Cloud Console → APIs & Services → Credentials → OAuth 2.0 Client**, add `https://<your-domain>` under **Authorized JavaScript origins**.
   - If your OAuth consent screen is in **Testing** mode, add the Gmail accounts that will sign in under **Google Auth Platform → Audience → Test users**.

## Project Structure

```text
├── firebase-applet-config.json   # Firebase web app configuration
├── index.html                    # Vite HTML entry point
├── package.json                  # Dependencies and scripts
└── src/
    ├── App.tsx                   # Main workspace shell and dispatch orchestration
    ├── components/               # Contacts, Purpose Composer, Dispatch, History, Sidebar, Modals
    ├── services/                 # Gmail OAuth/API client, spreadsheet & draft upload, local storage
    ├── types/                    # Shared TypeScript interfaces
    └── utils/                    # Column detection, template rendering, draft parser, auth errors & tests
```

## License

MIT License. Copyright (c) 2026 Nirmalya Biswas. See [LICENSE](LICENSE) for the full text.
