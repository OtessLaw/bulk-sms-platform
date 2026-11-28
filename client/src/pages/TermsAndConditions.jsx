import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';

export default function TermsAndConditions() {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col font-sans">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-[#0a0a0a]/95 backdrop-blur border-b border-[#262626] px-5 py-3.5 sm:px-8">
        <div className="max-w-[1100px] mx-auto flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 text-decoration-none">
            <img src="/logo.png" alt="FasReach" className="h-[30px] w-auto block" onError={(e) => { e.target.src = '/logo.jpg'; }} />
            <span className="text-[1.3rem] font-bold tracking-tight text-white">
              <span className="text-[#b58a3a]">Fas</span>Reach.
            </span>
          </Link>

          <div className="flex items-center gap-2.5">
            <Link
              to="/login"
              className="inline-flex items-center justify-center px-4 py-1.5 text-sm font-semibold rounded-full border border-[#404040] text-white hover:border-[#b58a3a] hover:text-[#b58a3a] transition-colors"
            >
              Log in
            </Link>
            <Link
              to="/register"
              className="inline-flex items-center justify-center px-4 py-1.5 text-sm font-semibold rounded-full bg-[#b58a3a] text-[#0a0a0a] hover:bg-[#c49a4a] transition-colors"
            >
              Sign up
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 py-10 px-5 sm:py-14 sm:px-8 max-w-[800px] mx-auto w-full leading-relaxed">
        <h1 className="text-3xl sm:text-4xl font-bold mb-1.5 tracking-tight">Terms &amp; Conditions</h1>
        <p className="text-[#a3a3a3] text-sm mb-8">Last Updated: 28 August 2026</p>

        <p className="text-[#a3a3a3] text-base mb-8">
          By accessing or using FasReach, you agree to be bound by these Terms &amp; Conditions. If you do not agree, you must not use the service.
        </p>

        <section className="mb-8">
          <h2 className="text-lg font-bold text-[#b58a3a] mb-2.5">1. Our Services</h2>
          <p className="text-[#a3a3a3]">
            FasReach provides SMS and voice messaging services, including bulk SMS, voice messaging, application programming interfaces (APIs), delivery reports, analytics, and related communication tools.
          </p>
        </section>

        <section className="mb-8">
          <h2 className="text-lg font-bold text-[#b58a3a] mb-2.5">2. Your Account</h2>
          <p className="text-[#a3a3a3] mb-3">You must provide accurate, complete, and current information when creating an account.</p>
          <p className="text-[#a3a3a3]">
            You are solely responsible for maintaining the confidentiality and security of your password, API keys, and all account credentials. You accept full responsibility for all activities that occur under your account.
          </p>
        </section>

        <section className="mb-8">
          <h2 className="text-lg font-bold text-[#b58a3a] mb-2.5">3. Acceptable Use</h2>
          <p className="text-[#a3a3a3] mb-3">You may use FasReach only for lawful purposes.</p>
          <p className="text-[#a3a3a3] mb-3">You must not use FasReach to send:</p>
          <ul className="space-y-1.5 pl-4 text-[#a3a3a3] list-disc marker:text-[#b58a3a]">
            <li>Spam or unsolicited messages</li>
            <li>Fraudulent, deceptive, or scam communications</li>
            <li>Phishing attempts or malicious links</li>
            <li>Threats, harassment, or abusive content</li>
            <li>Misleading or false communications</li>
            <li>Any illegal content</li>
          </ul>
          <p className="text-[#a3a3a3] mt-3">
            You must possess the appropriate consent, permission, or other lawful basis required under applicable law before contacting any recipient.
          </p>
        </section>

        <section className="mb-8">
          <h2 className="text-lg font-bold text-[#b58a3a] mb-2.5">4. SMS and Voice Communications</h2>
          <p className="text-[#a3a3a3] mb-3">
            You are solely responsible for the content of all SMS and voice communications transmitted through your account.
          </p>
          <p className="text-[#a3a3a3] mb-3">
            You must not use FasReach to impersonate any person, business, organisation, or government agency.
          </p>
          <p className="text-[#a3a3a3]">
            Where call recording or monitoring occurs, you are responsible for obtaining all consents required by applicable law.
          </p>
        </section>

        <section className="mb-8">
          <h2 className="text-lg font-bold text-[#b58a3a] mb-2.5">5. Delivery</h2>
          <p className="text-[#a3a3a3] mb-3">
            FasReach makes reasonable efforts to deliver SMS and voice communications. Delivery may be affected by telecommunications networks, recipient devices, network congestion, technical issues, or other factors beyond our control.
          </p>
          <p className="text-[#a3a3a3]">
            Accordingly, FasReach does not guarantee successful delivery of every message or voice communication.
          </p>
        </section>

        <section className="mb-8">
          <h2 className="text-lg font-bold text-[#b58a3a] mb-2.5">6. Payments</h2>
          <p className="text-[#a3a3a3] mb-3">
            You agree to pay all applicable fees as displayed by FasReach at the time of purchase or use.
          </p>
          <p className="text-[#a3a3a3] mb-3">
            Prices and service charges may be updated from time to time.
          </p>
          <p className="text-[#a3a3a3]">
            Purchased credits and services are subject to the then-current refund and usage policies published by FasReach.
          </p>
        </section>

        <section className="mb-8">
          <h2 className="text-lg font-bold text-[#b58a3a] mb-2.5">7. Account Suspension and Termination</h2>
          <p className="text-[#a3a3a3]">
            FasReach may suspend or terminate any account that violates these Terms, is involved in fraud or abuse, or presents a security, legal, or operational risk, without prior notice where reasonably necessary.
          </p>
        </section>

        <section className="mb-8">
          <h2 className="text-lg font-bold text-[#b58a3a] mb-2.5">8. Service Availability</h2>
          <p className="text-[#a3a3a3]">
            FasReach endeavours to maintain reliable service. However, FasReach does not warrant that the service will be uninterrupted, error-free, or available at all times.
          </p>
        </section>

        <section className="mb-8">
          <h2 className="text-lg font-bold text-[#b58a3a] mb-2.5">9. Your Responsibilities</h2>
          <p className="text-[#a3a3a3]">
            You remain fully responsible for the content of your messages, the accuracy and legality of your contact lists, all account activity, and compliance with all applicable laws and regulations.
          </p>
        </section>

        <section className="mb-8">
          <h2 className="text-lg font-bold text-[#b58a3a] mb-2.5">10. Privacy</h2>
          <p className="text-[#a3a3a3]">
            Your use of FasReach is also governed by our{' '}
            <Link to="/privacy" className="text-[#b58a3a] hover:underline">
              Privacy Policy
            </Link>
            , which describes how we collect, use, and protect personal information.
          </p>
        </section>

        <section className="mb-8">
          <h2 className="text-lg font-bold text-[#b58a3a] mb-2.5">11. Changes to These Terms</h2>
          <p className="text-[#a3a3a3]">
            FasReach may revise these Terms from time to time. Continued use of the service after the publication of updated Terms constitutes acceptance of the revised Terms, to the extent permitted by applicable law.
          </p>
        </section>

        <section className="mb-8">
          <h2 className="text-lg font-bold text-[#b58a3a] mb-2.5">12. Governing Law</h2>
          <p className="text-[#a3a3a3]">
            These Terms are governed by the laws of the Republic of Ghana, subject to any mandatory legal requirements that apply.
          </p>
        </section>

        <section className="mb-8">
          <h2 className="text-lg font-bold text-[#b58a3a] mb-2.5">13. Contact</h2>
          <p className="text-[#a3a3a3] mb-3">For questions or support regarding these Terms:</p>
          <p className="text-[#a3a3a3]">
            <strong className="text-white">FasReach</strong><br />
            Email: <a href="mailto:fasreachsupport@gmail.com" className="text-[#b58a3a] hover:underline">fasreachsupport@gmail.com</a><br />
            Website: <a href="https://www.fasreach.com/" className="text-[#b58a3a] hover:underline">https://www.fasreach.com</a>
          </p>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#262626] bg-[#0a0a0a] px-5 py-8 sm:px-8">
        <div className="max-w-[1100px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#a3a3a3]">
          <div>© {new Date().getFullYear()} FasReach. All rights reserved.</div>
          <div className="flex items-center gap-6">
            <Link to="/terms" className="text-[#b58a3a]">Terms</Link>
            <Link to="/privacy" className="hover:text-[#b58a3a] transition-colors">Privacy Policy</Link>
            <Link to="/" className="hover:text-[#b58a3a] transition-colors">Home</Link>
          </div>
          <div>Accra, Ghana 🇬🇭</div>
        </div>
      </footer>
    </div>
  );
}
