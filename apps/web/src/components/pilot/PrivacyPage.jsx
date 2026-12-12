// Plain-English privacy notice (public page: /privacy).
import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { PILOT_POINTS } from './pilotText';

const H = ({ children, id }) => <h2 id={id} className="text-base font-bold text-white mt-6 mb-2">{children}</h2>;
const L = ({ items }) => <ul className="list-disc pl-5 space-y-1.5">{items.map((t) => <li key={t}>{t}</li>)}</ul>;

export default function PrivacyPage() {
  return (
    <article className="max-w-3xl mx-auto bg-slate-800 border border-slate-700 rounded-2xl p-6 sm:p-8 text-sm text-slate-200 leading-relaxed">
      <div className="flex items-center gap-3">
        <ShieldCheck className="h-7 w-7 text-emerald-300" aria-hidden="true" />
        <h2 className="text-xl font-extrabold text-white">How Skill Nova uses your data</h2>
      </div>
      <p className="text-xs text-slate-400 mt-1">Version 1 · December 2026 · In plain English</p>

      <H>What we keep</H>
      <L items={[
        'Your account: name, email, password (stored only as a one-way hash), role, target role and level.',
        'What you make in the app: roadmaps and progress, quiz and coding results, interview scores and feedback, resume analyses and your resume builder data, job applications, notifications.',
        'Wellbeing: check-ins (mood, stress, sleep), PHQ-9 / GAD-7 answers and scores, journal entries, messages with counsellors and session bookings. Journal text, chat messages and booking reasons are encrypted in the database.',
        'Feedback you send (anonymous unless you allow contact).',
      ]} />

      <H>Who can see it</H>
      <L items={[
        'You can see all of it, and download it any time (Settings & Privacy → Download my data).',
        'Counsellors see your name only when you book a session or message them, or if you turn on "share with counsellors". Otherwise a crisis alert reaches them without your name.',
        'Nobody else at the college gets access through the app. We never sell or share data for advertising.',
      ]} />

      <H>AI services</H>
      <L items={[
        'Some features send text to an AI provider (Groq) to write answers: tutor questions, roadmap goals, quiz topics, interview answers and recordings, resume text and GitHub links.',
        'Mental Guru messages go to the AI provider only if you turn on "AI replies". Without it, Guru uses built-in replies on our server.',
        'Journal text goes to the AI provider only if the college turns on the extra crisis check, and this page will then say so.',
        'The emotion and search models run on our own server.',
      ]} />

      <H>Safety</H>
      <p>Journal entries and chat messages are checked for signs of crisis so that help can be offered quickly. Skill Nova is <strong>not an emergency service</strong>. If you are in danger or crisis, call <strong>Tele-MANAS 14416</strong> (24/7, free) or <strong>112</strong>.</p>

      <H>Your choices and rights</H>
      <L items={[
        'In Settings & Privacy you can turn off saving wellbeing data, sharing with counsellors, AI replies, reminder emails and the pilot study.',
        'You can download all your data, or delete your account and everything linked to it. Deleted data is gone from backups within 14 days.',
        'These follow India\'s Digital Personal Data Protection Act, 2023.',
      ]} />

      <H>Cookies and other sites</H>
      <p>We use one login cookie and nothing for tracking or ads. The installed app (on your phone) keeps only the app's own files, never your data. Fonts load from Google Fonts, and the code editor loads from cdn.jsdelivr.net. These services see your IP address, as with any website.</p>

      <H id="pilot">Pilot study</H>
      <L items={PILOT_POINTS} />

      <H>Questions</H>
      <p>Ask your counsellor, or contact the Skill Nova project team at your college. You can also send a message with "Send feedback".</p>
    </article>
  );
}
