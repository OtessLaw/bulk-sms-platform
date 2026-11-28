import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';

export default function PrivacyPolicy() {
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
        <h1 className="text-3xl sm:text-4xl font-bold mb-1.5 tracking-tight">Privacy Policy</h1>
        <p className="text-[#a3a3a3] text-sm mb-8">Last Updated: 28 August 2026</p>

        <p className="text-[#a3a3a3] text-base mb-8">
          FasReach (“we”, “us”, or “our”) provides SMS and voice messaging services to businesses, organisations, developers, and individuals. This Privacy Policy explains how we collect, use, share, and protect personal information in connection with our services.
        </p>

        <section className="mb-8">
          <h2 className="text-lg font-bold text-[#b58a3a] mb-2.5">1. Information We Collect</h2>
          <p className="text-[#a3a3a3] mb-3">We may collect the following categories of information:</p>
          <ul className="space-y-1.5 pl-4 text-[#a3a3a3] list-disc marker:text-[#b58a3a]">
            <li>Name and email address</li>
            <li>Phone numbers</li>
            <li>Account and login information</li>
            <li>Contact lists uploaded by customers</li>
            <li>SMS and voice message information (including content, metadata, and delivery status)</li>
            <li>Payment and transaction information</li>
            <li>Technical information, such as IP address, device information, and related log data</li>
          </ul>
        </section>

        <section className="mb-8">
          <h2 className="text-lg font-bold text-[#b58a3a] mb-2.5">2. How We Use Your Information</h2>
          <p className="text-[#a3a3a3] mb-3">We use the information we collect to:</p>
          <ul className="space-y-1.5 pl-4 text-[#a3a3a3] list-disc marker:text-[#b58a3a]">
            <li>Create, manage, and secure your account</li>
            <li>Provide SMS and voice messaging services</li>
            <li>Process payments</li>
            <li>Deliver messages and generate delivery reports</li>
            <li>Provide customer support</li>
            <li>Improve, maintain, and secure our services</li>
            <li>Detect, prevent, and respond to fraud, spam, and abuse</li>
            <li>Comply with applicable legal and regulatory obligations</li>
          </ul>
        </section>

        <section className="mb-8">
          <h2 className="text-lg font-bold text-[#b58a3a] mb-2.5">3. Contact Lists</h2>
          <p className="text-[#a3a3a3] mb-3">
            If you upload phone numbers or other personal information belonging to third parties, you are solely responsible for ensuring that you have obtained the necessary consent, permission, or other lawful basis required under applicable law to contact those individuals.
          </p>
          <p className="text-[#a3a3a3]">
            You must not use FasReach to transmit unlawful, fraudulent, abusive, or unsolicited communications.
          </p>
        </section>

        <section className="mb-8">
          <h2 className="text-lg font-bold text-[#b58a3a] mb-2.5">4. SMS and Voice Data</h2>
          <p className="text-[#a3a3a3] mb-3">
            In order to deliver our services, we process phone numbers, message content, delivery information, and related technical data.
          </p>
          <p className="text-[#a3a3a3]">
            Where a FasReach feature stores voice recordings, such recordings will be handled in accordance with applicable privacy and data-protection requirements.
          </p>
        </section>

        <section className="mb-8">
          <h2 className="text-lg font-bold text-[#b58a3a] mb-2.5">5. Sharing of Information</h2>
          <p className="text-[#a3a3a3] mb-3">We do not sell your personal information.</p>
          <p className="text-[#a3a3a3] mb-3">
            We may share information with trusted third-party service providers only to the extent necessary to operate FasReach. These providers may include telecommunications carriers, payment processors, hosting providers, and other technology partners.
          </p>
          <p className="text-[#a3a3a3]">
            We may also disclose information when required by law, regulation, legal process, or governmental request, or where necessary to protect the rights, property, or safety of FasReach, our users, or others.
          </p>
        </section>

        <section className="mb-8">
          <h2 className="text-lg font-bold text-[#b58a3a] mb-2.5">6. Security</h2>
          <p className="text-[#a3a3a3] mb-3">
            We implement reasonable technical and organisational measures designed to protect the information we process. However, no method of transmission or storage over the internet can be guaranteed to be completely secure.
          </p>
          <p className="text-[#a3a3a3]">
            You remain responsible for maintaining the confidentiality of your account password and API credentials.
          </p>
        </section>

        <section className="mb-8">
          <h2 className="text-lg font-bold text-[#b58a3a] mb-2.5">7. Your Rights</h2>
          <p className="text-[#a3a3a3] mb-3">Where applicable under relevant data-protection laws, you may have the right to:</p>
          <ul className="space-y-1.5 pl-4 text-[#a3a3a3] list-disc marker:text-[#b58a3a]">
            <li>Request access to the personal information we hold about you</li>
            <li>Request correction of inaccurate information</li>
            <li>Request deletion of your personal information</li>
            <li>Object to certain processing activities</li>
          </ul>
          <p className="text-[#a3a3a3] mt-3">
            Requests may be submitted using the contact details provided below. We will respond in accordance with applicable legal requirements.
          </p>
        </section>

        <section className="mb-8">
          <h2 className="text-lg font-bold text-[#b58a3a] mb-2.5">8. Cookies</h2>
          <p className="text-[#a3a3a3]">
            FasReach may use cookies and similar technologies to maintain user sessions, enhance security, remember preferences, and analyse website usage.
          </p>
        </section>

        <section className="mb-8">
          <h2 className="text-lg font-bold text-[#b58a3a] mb-2.5">9. Changes to This Privacy Policy</h2>
          <p className="text-[#a3a3a3]">
            We may update this Privacy Policy from time to time. The most recent version will always be published on this page, and the “Last Updated” date will be revised accordingly. Continued use of FasReach after any changes constitutes acceptance of the updated Policy, to the extent permitted by law.
          </p>
        </section>

        <section className="mb-8">
          <h2 className="text-lg font-bold text-[#b58a3a] mb-2.5">10. Contact</h2>
          <p className="text-[#a3a3a3] mb-3">For privacy-related questions, requests, or concerns, please contact:</p>
          <p className="text-[#a3a3a3]">
            <strong className="text-white">FasReach</strong><br />
            Email: <a href="mailto:fasreachsupport@gmail.com" className="text-[#b58a3a] hover:underline">fasreachsupport@gmail.com</a><br />
            Website: <a href="https://www.fasreach.com/" className="text-[#b58a3a] hover:underline">https://www.fasreach.com</a>
          </p>
          <p className="text-[#a3a3a3] mt-4">
            FasReach is committed to handling personal information responsibly and in accordance with applicable data-protection requirements under the laws of the Republic of Ghana.
          </p>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#262626] bg-[#0a0a0a] px-5 py-8 sm:px-8">
        <div className="max-w-[1100px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#a3a3a3]">
          <div>© {new Date().getFullYear()} FasReach. All rights reserved.</div>
          <div className="flex items-center gap-6">
            <Link to="/terms" className="hover:text-[#b58a3a] transition-colors">Terms</Link>
            <Link to="/privacy" className="text-[#b58a3a]">Privacy Policy</Link>
            <Link to="/" className="hover:text-[#b58a3a] transition-colors">Home</Link>
          </div>
          <div>Accra, Ghana 🇬🇭</div>
        </div>
      </footer>
    </div>
  );
}
