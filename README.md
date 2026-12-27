# 📚 Student OS — Study Planner

A free, private, single-page study planner for college students. Plan your
week, protect your focus, and never miss an exam, deadline, or dollar —
**no account, no tracking, no server**. Everything is stored locally in
your browser (`localStorage`).

<!-- Screenshot: add a screenshot of the Study Planner tab here, e.g.
     ![Student OS screenshot](screenshot.png) -->

## ✨ Features

### 📚 Study Planner (hero)
- **Weekly study schedule builder** — add study blocks (course, day,
  start/end time) and see your whole week at a glance, with today highlighted
- **Pomodoro timer** — 25-minute focus / 5-minute break with
  start, pause, and reset; tracks focus minutes and completed cycles today
- **Study hours by course** — automatic weekly totals per course with a
  bar visualization, so you can see if your time matches your priorities
- **Exam countdown** — add exams and watch the days-left counter; the next
  exam is always front and center

### 🎓 GPA Calculator
- Add courses with credits and letter grades (A through F, with +/−)
- Live term GPA, quality points, and cumulative GPA with an optional
  prior-record input — perfect for "what-if" grade planning

### 🏆 Scholarship Tracker
- Track name, amount, deadline, and status (researching → won 🎉)
- Sorted by deadline with days-left countdowns; overdue items flagged red
- Total potential winnings and "due in the next 30 days" at a glance
- Ships with 3 clearly-marked **EXAMPLE** entries — delete them and add your own

### 💰 Semester Budget
- Income vs. expenses with remaining balance, per-month breakdown
  (4-month term), and savings rate
- Visual spending bar and a plain-English verdict on where you stand

### ✅ Assignment Planner
- Add tasks with course and due date, check them off as you finish
- Overdue / due-this-week counts and completion progress

## 🚀 Run it

No build step, no dependencies. Either:

```bash
# Option 1: just open the file
open index.html

# Option 2: serve it locally
npx serve .
# or
python3 -m http.server 8000
```

## ☁️ Deploy on Vercel

1. Push this repo to GitHub.
2. Go to [vercel.com/new](https://vercel.com/new) and import the repository.
3. Framework preset: **Other**. No build command, no output directory —
   it's plain static HTML/CSS/JS.
4. Deploy. Every future `git push` redeploys automatically.

(Works the same on Netlify, GitHub Pages, or any static host.)

## 🛠️ Tech

- Vanilla **HTML / CSS / JavaScript** — zero dependencies, zero CDNs
- `localStorage` persistence (your data never leaves your device)
- Responsive dark UI, works on phone and desktop
- Accessible labels, keyboard-friendly forms, live countdown badges

## 🔒 Privacy

There is no backend and no analytics. Clearing your browser data (or the
"Reset all data" button) erases everything.

## 📄 License

MIT — use it, fork it, make it yours. Good luck this semester! 🎓
