import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import API from '../services/api';

export default function LandingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState(null);

  // Live platform SMS rate from system settings (default to 0.04)
  const [smsRate, setSmsRate] = useState(0.04);

  // Phone slideshow in hero
  const [heroSlide, setHeroSlide] = useState(0);

  // Features carousel
  const [featureIndex, setFeatureIndex] = useState(0);

  // Pricing calculator state
  const [pricingTab, setPricingTab] = useState('SMS');
  const [budgetValue, setBudgetValue] = useState('');

  // Delivery rate circle animated counter
  const [counterVal, setCounterVal] = useState(0);
  const circleRef = useRef(null);
  const hasAnimatedCircle = useRef(false);

  // API Integrations Marquee
  const [selectedPill, setSelectedPill] = useState(null);
  const [isMarqueePaused, setIsMarqueePaused] = useState(false);

  // Fetch dynamic SMS pricing
  useEffect(() => {
    let isMounted = true;
    API.get('/wallet')
      .then((res) => {
        if (isMounted && res.data?.data?.ratePerUnit) {
          setSmsRate(Number(res.data.data.ratePerUnit) || 0.04);
        }
      })
      .catch(() => {
        // Fallback to default
      });
    return () => {
      isMounted = false;
    };
  }, []);

  // Chatbase Script Loader
  useEffect(() => {
    if (!window.chatbase || window.chatbase('getState') !== 'initialized') {
      window.chatbase = (...args) => {
        if (!window.chatbase.q) {
          window.chatbase.q = [];
        }
        window.chatbase.q.push(args);
      };
      window.chatbase = new Proxy(window.chatbase, {
        get(target, prop) {
          if (prop === 'q') return target.q;
          return (...args) => target(prop, ...args);
        },
      });
    }

    const scriptId = 'chatbase-embed-script';
    if (!document.getElementById(scriptId)) {
      const script = document.createElement('script');
      script.id = scriptId;
      script.src = 'https://www.chatbase.co/embed.min.js';
      script.id = 'Fe1eGRpV2CXOlZNESp5wk';
      script.domain = 'www.chatbase.co';
      document.body.appendChild(script);
    }
  }, []);

  // Hero slideshow auto-advance (4s)
  useEffect(() => {
    const timer = setInterval(() => {
      setHeroSlide((prev) => (prev === 0 ? 1 : 0));
    }, 4000);
    return () => clearInterval(timer);
  }, []);

  // Features carousel auto-advance (3.5s)
  useEffect(() => {
    const timer = setInterval(() => {
      setFeatureIndex((prev) => (prev + 1) % 8);
    }, 3500);
    return () => clearInterval(timer);
  }, []);

  // Delivery circle intersection observer
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && !hasAnimatedCircle.current) {
          hasAnimatedCircle.current = true;
          let current = 0;
          const target = 99;
          const interval = setInterval(() => {
            current += 1;
            setCounterVal(current);
            if (current >= target) {
              clearInterval(interval);
            }
          }, 18);
        }
      },
      { threshold: 0.4 }
    );

    if (circleRef.current) {
      observer.observe(circleRef.current);
    }

    return () => observer.disconnect();
  }, []);

  // FAQ toggle
  const toggleFaq = (index) => {
    setOpenFaq(openFaq === index ? null : index);
  };

  // Pricing packages
  const packages = {
    SMS: {
      name: 'Standard',
      price: 10,
      units: Math.round(10 / smsRate).toLocaleString(),
      unitLabel: 'SMS included',
      rate: smsRate,
      rateDisplay: smsRate.toFixed(2),
      rateLabel: 'GHS per SMS',
      unitWord: 'SMS',
    },
    Voice: {
      name: 'Standard',
      price: 20,
      units: '100',
      unitLabel: 'Minutes included',
      rate: 0.2,
      rateDisplay: '0.05',
      rateLabel: 'GHS per 15 seconds',
      unitWord: 'min',
    },
  };

  const currentPkg = packages[pricingTab];

  // Calculate budget estimate
  let budgetResult = '';
  const parsedBudget = parseFloat(budgetValue);
  if (!isNaN(parsedBudget) && parsedBudget > 0) {
    const units = parsedBudget / currentPkg.rate;
    const formatted =
      pricingTab === 'SMS'
        ? Math.round(units).toLocaleString()
        : units.toFixed(1);
    budgetResult = `≈ ${formatted} ${currentPkg.unitWord}`;
  }

  // Feature slides
  const featureList = [
    {
      title: 'Delivery analytics',
      desc: 'Track your SMS performance in real time with clear delivery reports and detailed analytics.',
    },
    {
      title: 'Schedule campaigns',
      desc: 'Queue messages for the perfect time, and automate recurring campaigns. Reach customers even while you sleep.',
    },
    {
      title: 'Team members',
      desc: 'Invite team members and work together seamlessly. Manage your campaigns and account activities as a team.',
    },
    {
      title: '24/7 dashboard access',
      desc: 'Access your FasReach dashboard anytime, anywhere. Manage your SMS and voice campaigns, contacts, and messages 24/7 with no downtime.',
    },
    {
      title: 'Custom Sender/Caller ID',
      desc: 'Send messages under your own business, church, school or brand name instead of a random number.',
    },
    {
      title: 'Developer API',
      desc: 'Plug FasReach straight into your app, CRM or website with a simple, well-documented REST API.',
    },
    {
      title: 'Text-to-Speech Engine',
      desc: 'Type your message and our TTS engine converts it to natural-sounding audio. Supports English, Twi and French.',
    },
    {
      title: 'Excel or CSV Upload',
      desc: 'Easily upload your contacts using Excel or CSV files and get started with your campaigns in seconds.',
    },
  ];

  // API platforms
  const platforms = [
    {
      name: 'Web',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="w-6 h-6">
          <circle cx="12" cy="12" r="9" />
          <ellipse cx="12" cy="12" rx="4" ry="9" />
          <line x1="3" y1="12" x2="21" y2="12" />
          <path d="M5 7h14M5 17h14" />
        </svg>
      ),
    },
    {
      name: 'CRM',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="w-6 h-6">
          <circle cx="9" cy="8" r="3.2" />
          <path d="M3.2 20c0-3.4 2.6-6 5.8-6s5.8 2.6 5.8 6" />
          <circle cx="17.3" cy="8.8" r="2.4" />
          <path d="M15.6 13.1c2.4.3 4.3 2.3 4.6 4.9" />
        </svg>
      ),
    },
    {
      name: 'App',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="w-6 h-6">
          <rect x="3" y="3" width="18" height="18" rx="4" />
          <rect x="6.4" y="6.4" width="5" height="5" rx="1.4" />
          <rect x="12.6" y="6.4" width="5" height="5" rx="1.4" />
          <rect x="6.4" y="12.6" width="5" height="5" rx="1.4" />
          <rect x="12.6" y="12.6" width="5" height="5" rx="1.4" />
        </svg>
      ),
    },
  ];

  const marqueeItems = [...platforms, ...platforms];

  const faqs = [
    {
      q: 'Can I send spam through FasReach?',
      a: 'No. FasReach is designed for legitimate communication—not spam, scams, or abusive messaging. Use the platform to send relevant, responsible messages to recipients who have agreed to receive communications from you.',
    },
    {
      q: 'Does my SMS or Voice credit expire?',
      a: "No. Any credit you top up on FasReach stays on your account indefinitely — use it whenever you're ready to send SMS or make Voice calls.",
    },
    {
      q: 'Can I send messages under my own business name?',
      a: 'Yes. FasReach supports custom Sender IDs for SMS and Caller IDs for Voice, so recipients see your business, church, school or brand name instead of a random number.',
    },
    {
      q: 'Is there an API for developers?',
      a: 'Yes. FasReach provides a simple REST API for both SMS and Voice so you can integrate bulk messaging and automated calls directly into your app, website or CRM.',
    },
    {
      q: 'Which networks does FasReach deliver to?',
      a: 'FasReach delivers to all major Ghanaian networks, including MTN, Telecel and AirtelTigo, with an average delivery rate of 99% for both SMS and Voice.',
    },
    {
      q: 'How does Voice SMS work?',
      a: 'Voice SMS lets you deliver important messages through automated voice calls. Simply upload your recipients, provide your voice message, and FasReach handles the delivery—making it easy to reach customers even when they may not read a text message.',
    },
  ];

  return (
    <div className="bg-[#12151b] text-white font-sans min-h-screen selection:bg-[#b58a3a] selection:text-black">
      {/* INLINE CSS FOR ADVANCED KEYFRAMES & CUSTOM EFFECTS */}
      <style>{`
        @keyframes scrollUp {
          0% { transform: translateY(0); }
          100% { transform: translateY(-50%); }
        }
        .animate-scrollUp {
          animation: scrollUp 12s linear infinite;
        }
        .marquee-paused {
          animation-play-state: paused !important;
        }
        .marquee-mask {
          mask-image: linear-gradient(180deg, transparent, black 25%, black 75%, transparent);
          -webkit-mask-image: linear-gradient(180deg, transparent, black 25%, black 75%, transparent);
        }
      `}</style>

      {/* HEADER */}
      <header className="fixed top-0 left-0 w-full z-50 bg-[#12151b]/95 backdrop-blur-md border-b border-[#222]">
        <div className="w-[92%] max-w-[1150px] mx-auto h-[72px] flex items-center justify-between">
          <a href="#home" className="text-[27px] font-black flex items-center tracking-tight">
            <img src="/logo.png" alt="FasReach logo" className="h-[34px] w-auto block mr-2" onError={(e) => { e.target.src = '/logo.jpg'; }} />
            <span className="text-[#c49a4a]">Fas</span>Reach.
          </a>

          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center gap-7">
            <a href="#home" className="text-[#ddd] text-sm hover:text-[#c49a4a] transition-colors">Home</a>
            <a href="#features" className="text-[#ddd] text-sm hover:text-[#c49a4a] transition-colors">Features</a>
            <a href="#pricing" className="text-[#ddd] text-sm hover:text-[#c49a4a] transition-colors">Pricing</a>
            <a href="#audience" className="text-[#ddd] text-sm hover:text-[#c49a4a] transition-colors">Who We Serve</a>
            <a href="#how" className="text-[#ddd] text-sm hover:text-[#c49a4a] transition-colors">How It Works</a>
            <a href="#faq" className="text-[#ddd] text-sm hover:text-[#c49a4a] transition-colors">FAQ</a>
          </nav>

          {/* Auth Actions */}
          <div className="flex items-center gap-2.5 sm:gap-3">
            <Link
              to="/login"
              className="text-[#ddd] text-xs sm:text-sm px-3.5 sm:px-4 py-2 rounded-full border border-[#444] hover:border-[#b58a3a] hover:text-[#c49a4a] transition-all whitespace-nowrap"
            >
              Log in
            </Link>
            <Link
              to="/register"
              className="bg-[#b58a3a] text-[#080808] text-xs sm:text-sm font-bold px-3.5 sm:px-5 py-2 rounded-full hover:bg-[#c49a4a] transition-all whitespace-nowrap"
            >
              Sign up
            </Link>

            {/* Mobile Hamburger Button */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden flex items-center justify-center w-9 h-9 rounded-full border border-[#333] text-white hover:text-[#b58a3a] transition-colors ml-1"
              aria-label="Toggle navigation menu"
            >
              ⋮
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Nav */}
        {mobileMenuOpen && (
          <nav className="md:hidden bg-[#050505] border-b border-[#222] px-6 py-5 flex flex-col gap-4 text-sm">
            <a href="#home" onClick={() => setMobileMenuOpen(false)} className="text-[#ddd] hover:text-[#c49a4a]">Home</a>
            <a href="#features" onClick={() => setMobileMenuOpen(false)} className="text-[#ddd] hover:text-[#c49a4a]">Features</a>
            <a href="#pricing" onClick={() => setMobileMenuOpen(false)} className="text-[#ddd] hover:text-[#c49a4a]">Pricing</a>
            <a href="#audience" onClick={() => setMobileMenuOpen(false)} className="text-[#ddd] hover:text-[#c49a4a]">Who We Serve</a>
            <a href="#how" onClick={() => setMobileMenuOpen(false)} className="text-[#ddd] hover:text-[#c49a4a]">How It Works</a>
            <a href="#faq" onClick={() => setMobileMenuOpen(false)} className="text-[#ddd] hover:text-[#c49a4a]">FAQ</a>
          </nav>
        )}
      </header>

      <main id="main-content">
        {/* HERO SECTION */}
        <section className="pt-[140px] pb-[80px] sm:pt-[150px] sm:pb-[100px] min-h-[760px] flex items-center" id="home">
          <div className="w-[92%] max-w-[1150px] mx-auto grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-12 lg:gap-16 items-center">
            {/* Left Column */}
            <div className="text-center lg:text-left">
              <div className="inline-block border border-[#705421] text-[#c49a4a] px-3.5 py-2 rounded-full text-xs mb-5 font-medium tracking-wide">
                Customer Engagement Platform
              </div>

              <h1 className="text-[44px] sm:text-[58px] lg:text-[75px] leading-[1.02] font-black tracking-[-2px] sm:tracking-[-3px]">
                Reach More People.{' '}
                <span className="text-[#c49a4a] block sm:inline">Grow Your Business.</span>
              </h1>

              <p className="text-[#aaa] text-base sm:text-[17px] max-w-[650px] mx-auto lg:mx-0 my-6 sm:my-7 leading-relaxed">
                Send Bulk SMS and Voice messages in Ghana to customers, students, members and audiences with FasReach.
                Reach more people and grow your business with simple, reliable marketing.
              </p>

              <div className="flex flex-wrap gap-3.5 justify-center lg:justify-start">
                <a
                  href="#features"
                  className="inline-block px-6 py-3.5 rounded-full font-bold text-xs sm:text-[13px] border border-[#555] text-white hover:border-[#b58a3a] hover:text-[#c49a4a] transition-all"
                >
                  Explore Features
                </a>
                <Link
                  to="/register"
                  className="inline-block px-6 py-3.5 rounded-full font-bold text-xs sm:text-[13px] bg-[#b58a3a] text-[#050505] hover:bg-[#c49a4a] hover:-translate-y-0.5 transition-all shadow-lg shadow-[#b58a3a]/20"
                >
                  Get Started Free
                </Link>
              </div>

              <div className="flex gap-8 sm:gap-9 mt-10 justify-center lg:justify-start">
                <div>
                  <strong className="block text-[#c49a4a] text-xl sm:text-[22px] font-bold">10K+</strong>
                  <span className="text-[#888] text-[11px]">SMS/Calls delivered</span>
                </div>
                <div>
                  <strong className="block text-[#c49a4a] text-xl sm:text-[22px] font-bold">98%</strong>
                  <span className="text-[#888] text-[11px]">Open Rate</span>
                </div>
                <div>
                  <strong className="block text-[#c49a4a] text-xl sm:text-[22px] font-bold">650+</strong>
                  <span className="text-[#888] text-[11px]">Happy Clients</span>
                </div>
              </div>
            </div>

            {/* Right Column: Hero Phone Slideshow */}
            <div className="flex flex-col items-center">
              <div className="w-full max-w-[420px] overflow-hidden rounded-3xl mx-auto">
                <div
                  className="flex transition-transform duration-500 ease-out"
                  style={{
                    width: '200%',
                    transform: `translateX(-${heroSlide * 50}%)`,
                  }}
                >
                  {/* Slide 1: SMS Notification */}
                  <div className="w-1/2 flex-shrink-0 flex flex-col items-center px-2 py-4">
                    <div className="text-[1.1rem] font-medium mb-4 text-[#f1f5f9] text-center">SMS Notification</div>
                    <div className="w-[240px] h-[480px] bg-[#111] rounded-[36px] border-[8px] border-[#222] shadow-[0_0_0_2px_#444,0_25px_50px_-12px_rgba(0,0,0,0.6)] relative overflow-hidden flex flex-col">
                      {/* Notch */}
                      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[110px] h-[22px] bg-[#111] rounded-b-[14px] z-10" />

                      {/* Status bar */}
                      <div className="h-9 bg-[#1c1c1e] flex justify-between items-center px-4 text-[11px] text-white font-medium z-0">
                        <span className="tabular-nums">9:41</span>
                        <div className="flex gap-1 items-center">
                          <span>100%</span>
                        </div>
                      </div>

                      {/* Screen content */}
                      <div className="flex-1 bg-black flex flex-col">
                        <div className="bg-[#1c1c1e] px-4 py-3 text-center border-b border-[#2c2c2e]">
                          <div className="text-[15px] font-semibold text-white">MY BRAND</div>
                          <div className="text-[11px] text-[#8e8e93] mt-0.5">Messages</div>
                        </div>
                        <div className="flex-1 p-3 flex flex-col gap-2.5 overflow-y-auto">
                          <div className="max-w-[85%] p-3 rounded-[18px] rounded-bl-sm bg-[#262626] text-white text-[13px] leading-snug">
                            <div className="text-[11px] font-semibold text-[#c49a4a] mb-1">MY BRAND</div>
                            Hello! Your order has been successfully confirmed. Thank you for choosing us.
                            <div className="text-[10px] text-[#8e8e93] mt-1 text-right">Just now</div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Slide 2: Incoming Voice Call */}
                  <div className="w-1/2 flex-shrink-0 flex flex-col items-center px-2 py-4">
                    <div className="text-[1.1rem] font-medium mb-4 text-[#f1f5f9] text-center">Incoming Voice Call</div>
                    <div className="w-[240px] h-[480px] bg-[#111] rounded-[36px] border-[8px] border-[#222] shadow-[0_0_0_2px_#444,0_25px_50px_-12px_rgba(0,0,0,0.6)] relative overflow-hidden flex flex-col">
                      {/* Notch */}
                      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[110px] h-[22px] bg-[#111] rounded-b-[14px] z-10" />

                      {/* Status bar */}
                      <div className="h-9 bg-[#1c1c1e] flex justify-between items-center px-4 text-[11px] text-white font-medium z-0">
                        <span className="tabular-nums">9:41</span>
                        <div className="flex gap-1 items-center">
                          <span>100%</span>
                        </div>
                      </div>

                      {/* Call Screen */}
                      <div className="flex-1 bg-gradient-to-b from-[#1c1c1e] to-black flex flex-col items-center justify-between py-8 px-5 text-center">
                        <div className="mt-4">
                          <div className="w-20 h-20 rounded-full bg-[#c49a4a] flex items-center justify-center text-[28px] font-bold text-white mx-auto mb-3 shadow-[0_8px_20px_rgba(196,154,74,0.4)]">
                            MB
                          </div>
                          <div className="text-[22px] font-semibold text-white mb-1">MY BRAND</div>
                          <div className="text-sm text-[#8e8e93]">Incoming call…</div>
                        </div>

                        <div className="flex gap-10 items-center mb-4">
                          <button
                            type="button"
                            className="w-14 h-14 rounded-full bg-[#ff3b30] text-white flex items-center justify-center text-xl shadow-lg"
                            aria-label="Decline"
                          >
                            ✕
                          </button>
                          <button
                            type="button"
                            className="w-14 h-14 rounded-full bg-[#34c759] text-white flex items-center justify-center text-xl shadow-lg"
                            aria-label="Accept"
                          >
                            📞
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Controls */}
              <div className="flex items-center justify-center gap-5 mt-6">
                <button
                  type="button"
                  onClick={() => setHeroSlide((prev) => (prev === 0 ? 1 : 0))}
                  className="w-10 h-10 rounded-full bg-white/10 border border-white/15 text-[#e2e8f0] text-lg flex items-center justify-center hover:bg-white/20 active:scale-95 transition-all"
                  aria-label="Previous slide"
                >
                  ‹
                </button>
                <div className="flex gap-2">
                  <span
                    onClick={() => setHeroSlide(0)}
                    className={`w-2 h-2 rounded-full cursor-pointer transition-all ${
                      heroSlide === 0 ? 'bg-[#b58a3a] scale-125' : 'bg-white/25'
                    }`}
                  />
                  <span
                    onClick={() => setHeroSlide(1)}
                    className={`w-2 h-2 rounded-full cursor-pointer transition-all ${
                      heroSlide === 1 ? 'bg-[#b58a3a] scale-125' : 'bg-white/25'
                    }`}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setHeroSlide((prev) => (prev === 0 ? 1 : 0))}
                  className="w-10 h-10 rounded-full bg-white/10 border border-white/15 text-[#e2e8f0] text-lg flex items-center justify-center hover:bg-white/20 active:scale-95 transition-all"
                  aria-label="Next slide"
                >
                  ›
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* STATS BAR */}
        <section className="border-y border-[#222] bg-[#12151b]">
          <div className="w-[92%] max-w-[1150px] mx-auto grid grid-cols-2 md:grid-cols-4">
            <div className="text-center py-7 px-2.5 border-r border-b md:border-b-0 border-[#222]">
              <strong className="text-[#c49a4a] text-2xl font-bold block">Low cost</strong>
              <p className="text-[#888] text-[11px] mt-1">SMS and Voice</p>
            </div>
            <div className="text-center py-7 px-2.5 border-b md:border-b-0 md:border-r border-[#222]">
              <strong className="text-[#c49a4a] text-2xl font-bold block">99%</strong>
              <p className="text-[#888] text-[11px] mt-1">Delivery Rate</p>
            </div>
            <div className="text-center py-7 px-2.5 border-r border-[#222]">
              <strong className="text-[#c49a4a] text-2xl font-bold block">∞</strong>
              <p className="text-[#888] text-[11px] mt-1">No Credit Expiration</p>
            </div>
            <div className="text-center py-7 px-2.5">
              <strong className="text-[#c49a4a] text-2xl font-bold block">API</strong>
              <p className="text-[#888] text-[11px] mt-1">Integration Ready</p>
            </div>
          </div>
        </section>

        {/* FEATURES & PRICING CALCULATOR */}
        <section className="py-20 sm:py-24" id="features">
          <div className="w-[92%] max-w-[1150px] mx-auto text-center md:text-left">
            <span className="text-[#c49a4a] text-[10px] font-bold tracking-[2px]">WHY FASREACH</span>
            <h2 className="text-[36px] sm:text-[46px] lg:text-[58px] font-bold leading-[1.05] tracking-[-2px] mt-3.5 mb-4">
              Built for businesses<br />that need to be heard
            </h2>
            <p className="text-[#888] max-w-[650px] text-sm leading-relaxed">
              Everything you need to plan, send and track Voice and SMS campaigns
              in Ghana — enjoy transparent pricing without the setup headaches or hidden fees.
            </p>
          </div>

          <div className="w-[92%] max-w-[920px] mx-auto mt-10 flex flex-col md:flex-row items-stretch justify-center gap-8 lg:gap-10">
            {/* Features Carousel Box */}
            <div className="w-full md:max-w-[420px] flex-shrink-0">
              <div className="relative w-full overflow-hidden rounded-xl bg-[#1e232b] border border-[#292929] shadow-lg h-full flex flex-col justify-between">
                <div
                  className="flex transition-transform duration-1000 ease-in-out"
                  style={{
                    transform: `translateX(-${featureIndex * 100}%)`,
                  }}
                >
                  {featureList.map((f, i) => (
                    <div key={i} className="min-w-full p-7 sm:p-8 text-center border-t-4 border-[#b58a3a] box-border">
                      <h3 className="text-xl sm:text-[1.4rem] font-semibold text-white mb-2">{f.title}</h3>
                      <p className="text-sm sm:text-[1.1rem] text-[#aaa] leading-relaxed">{f.desc}</p>
                    </div>
                  ))}
                </div>

                {/* Nav buttons */}
                <button
                  type="button"
                  onClick={() => setFeatureIndex((prev) => (prev - 1 + featureList.length) % featureList.length)}
                  className="absolute top-1/2 -translate-y-1/2 left-2.5 w-9 h-9 rounded-full bg-[#1e232b]/90 border border-[#444] text-[#ddd] flex items-center justify-center text-lg hover:bg-[#b58a3a] hover:text-[#050505] transition-colors z-10"
                  aria-label="Previous feature"
                >
                  ‹
                </button>
                <button
                  type="button"
                  onClick={() => setFeatureIndex((prev) => (prev + 1) % featureList.length)}
                  className="absolute top-1/2 -translate-y-1/2 right-2.5 w-9 h-9 rounded-full bg-[#1e232b]/90 border border-[#444] text-[#ddd] flex items-center justify-center text-lg hover:bg-[#b58a3a] hover:text-[#050505] transition-colors z-10"
                  aria-label="Next feature"
                >
                  ›
                </button>

                {/* Dots */}
                <div className="text-center py-3 bg-[#1e232b]">
                  {featureList.map((_, i) => (
                    <span
                      key={i}
                      onClick={() => setFeatureIndex(i)}
                      className={`inline-block w-2.5 h-2.5 mx-1 rounded-full cursor-pointer transition-colors ${
                        featureIndex === i ? 'bg-[#b58a3a]' : 'bg-[#444]'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Pricing Calculator Box */}
            <div className="w-full md:max-w-[380px]" id="pricing">
              <div className="w-full bg-[#1e232b] rounded-2xl border border-[#292929] shadow-xl overflow-hidden h-full flex flex-col justify-between">
                <div className="p-5 pb-4">
                  <div className="flex bg-[#12151b] rounded-full p-1">
                    <button
                      type="button"
                      onClick={() => setPricingTab('SMS')}
                      className={`flex-1 py-2 text-xs font-medium rounded-full transition-all ${
                        pricingTab === 'SMS' ? 'bg-[#b58a3a] text-[#050505] font-bold' : 'text-[#aaa]'
                      }`}
                    >
                      SMS
                    </button>
                    <button
                      type="button"
                      onClick={() => setPricingTab('Voice')}
                      className={`flex-1 py-2 text-xs font-medium rounded-full transition-all ${
                        pricingTab === 'Voice' ? 'bg-[#b58a3a] text-[#050505] font-bold' : 'text-[#aaa]'
                      }`}
                    >
                      Voice
                    </button>
                  </div>
                </div>

                <div className="px-5 pb-6">
                  <div className="relative bg-[#b58a3a] rounded-[18px] p-5 text-[#050505] shadow-[0_8px_20px_rgba(181,138,58,0.25)]">
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-white text-[#705421] text-[11px] font-semibold px-3 py-1 rounded-full shadow-md whitespace-nowrap">
                      Pay as you Go
                    </div>

                    <div className="flex justify-between items-start gap-3 mt-2 mb-4">
                      <div>
                        <div className="text-[11px] text-[#050505]/75 font-medium tracking-wide">
                          {currentPkg.name}
                        </div>
                        <div className="text-[28px] font-bold leading-tight text-[#050505]">
                          GHS {currentPkg.price}
                        </div>
                      </div>

                      <div className="bg-[#050505]/15 rounded-xl p-2.5 min-w-[130px]">
                        <div className="text-[11px] text-[#050505]/80 leading-snug mb-1">
                          Have a budget amount?
                        </div>
                        <div className="relative">
                          <span className="absolute left-2 top-1/2 -translate-y-1/2 text-xs text-[#050505]/70 font-semibold">
                            GHS
                          </span>
                          <input
                            type="number"
                            min="0"
                            step="any"
                            placeholder="0.00"
                            value={budgetValue}
                            onChange={(e) => setBudgetValue(e.target.value)}
                            className="w-full bg-white/25 border border-[#050505]/20 rounded-lg pl-9 pr-2 py-1 text-xs text-[#050505] font-semibold outline-none focus:border-[#050505]/50 placeholder-[#050505]/40"
                          />
                        </div>
                        <div className="mt-1 text-[11px] text-[#050505] font-semibold min-h-[16px]">
                          {budgetResult}
                        </div>
                      </div>
                    </div>

                    <div className="flex justify-between mb-3 text-xs">
                      <div>
                        <div className="text-[15px] font-bold text-[#050505]">{currentPkg.units}</div>
                        <div className="text-[11px] text-[#050505]/75">{currentPkg.unitLabel}</div>
                      </div>
                      <div className="text-right">
                        <div className="text-[15px] font-bold text-[#050505]">{currentPkg.rateDisplay}</div>
                        <div className="text-[11px] text-[#050505]/75">{currentPkg.rateLabel}</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 text-xs text-[#050505] font-medium mb-4">
                      <span className="text-base font-bold">∞</span>
                      <span>Non-Expiry Credits</span>
                    </div>

                    <Link
                      to="/register"
                      className="block w-full text-center bg-[#050505] text-[#b58a3a] font-semibold text-sm py-2.5 rounded-xl hover:bg-[#1a1a1a] hover:text-[#c49a4a] transition-all"
                    >
                      Get Started
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Bulk Discount Card */}
          <div className="bg-[#1e232b] rounded-2xl p-6 max-w-[280px] mx-auto mt-8 border border-[#292929] text-center">
            <h3 className="text-lg font-medium text-[#b58a3a] mb-2">High volume discounts</h3>
            <p className="text-xs text-white leading-relaxed mb-4">
              Want to send large SMS / Voice campaigns? Get discounted pricing.
            </p>
            <a
              href="mailto:fasreachsupport@gmail.com"
              className="inline-flex items-center gap-2 bg-[#b58a3a] text-black text-xs font-semibold px-4 py-2 rounded-full hover:bg-[#c49a4a] transition-all group"
            >
              Contact us <span className="group-hover:translate-x-1 transition-transform">→</span>
            </a>
          </div>
        </section>

        {/* DELIVERY CIRCLE SECTION */}
        <section className="py-20 sm:py-24 bg-[#12151b] border-t border-[#222]" id="delivery">
          <div className="w-[92%] max-w-[1150px] mx-auto grid grid-cols-1 md:grid-cols-2 gap-12 lg:gap-16 items-center">
            <div className="text-center md:text-left">
              <span className="text-[#c49a4a] text-[10px] font-bold tracking-[2px]">RELIABILITY</span>
              <h2 className="text-[36px] sm:text-[46px] lg:text-[58px] font-bold leading-[1.05] tracking-[-2px] mt-3.5 mb-4">
                Every message,<br />where it's meant to go
              </h2>
              <p className="text-[#888] text-sm leading-relaxed max-w-[500px] mx-auto md:mx-0">
                FasReach routes every SMS and Voice call through direct network connections
                across Ghana, so your campaigns reach real people — not spam
                filters or dead numbers.
              </p>

              <div className="mt-6 flex flex-col gap-3 text-xs sm:text-sm text-[#ccc]">
                <div className="flex items-center gap-2 justify-center md:justify-start">
                  <span className="text-[#c49a4a] font-bold">✓</span> Direct routes to MTN, Telecel and AirtelTigo
                </div>
                <div className="flex items-center gap-2 justify-center md:justify-start">
                  <span className="text-[#c49a4a] font-bold">✓</span> Real-time delivery reports on every message
                </div>
                <div className="flex items-center gap-2 justify-center md:justify-start">
                  <span className="text-[#c49a4a] font-bold">✓</span> Automatic retry on temporary network failures
                </div>
                <div className="flex items-center gap-2 justify-center md:justify-start">
                  <span className="text-[#c49a4a] font-bold">✓</span> Clean number validation before you send
                </div>
              </div>
            </div>

            <div className="flex justify-center" ref={circleRef}>
              <div
                className="w-[260px] h-[260px] sm:w-[300px] sm:h-[300px] rounded-full relative flex items-center justify-center shadow-[0_0_60px_rgba(181,138,58,0.08)] transition-all"
                style={{
                  background: `conic-gradient(#c49a4a 0deg, #c49a4a ${(counterVal / 100) * 360}deg, #202020 ${(counterVal / 100) * 360}deg)`,
                }}
              >
                {/* Inner cutout */}
                <div className="absolute w-[234px] h-[234px] sm:w-[272px] sm:h-[272px] rounded-full bg-[#090909]" />
                <div className="relative z-10 text-center">
                  <div className="text-[62px] sm:text-[75px] font-black leading-none text-white">
                    {counterVal}
                    <span className="text-[#c49a4a] text-2xl sm:text-[27px] font-bold">%</span>
                  </div>
                  <p className="text-[#888] text-[11px] mt-2">Average delivery rate</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* USE CASE EXAMPLES */}
        <section className="py-16 bg-[#12151b] border-t border-[#222]">
          <div className="w-[92%] max-w-[1150px] mx-auto text-center md:text-left">
            <span className="text-[#c49a4a] text-[10px] font-bold tracking-[2px]">USE CASES</span>
            <h2 className="text-[32px] sm:text-[42px] font-bold leading-tight tracking-[-1.5px] mt-3 mb-6">
              One platform,<br />every kind of message
            </h2>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5 mt-4">
              {[
                { title: 'Promo', sub: 'Sales & offers' },
                { title: 'School', sub: 'Attendance & fees' },
                { title: 'Church', sub: 'Service reminders' },
                { title: 'NGO', sub: 'Outreach alerts' },
                { title: 'Event', sub: 'Invites & RSVPs' },
                { title: 'Alerts', sub: 'OTP & notices' },
              ].map((item, i) => (
                <div
                  key={i}
                  className="bg-[#1e232b] border border-[#222] rounded-lg p-3 sm:py-3.5 text-center hover:border-[#b58a3a] hover:-translate-y-0.5 transition-all cursor-pointer"
                >
                  <span className="block text-[#c49a4a] text-xs font-bold">{item.title}</span>
                  <small className="text-[#777] text-[9px]">{item.sub}</small>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* WHO WE SERVE */}
        <section className="py-20 sm:py-24" id="audience">
          <div className="w-[92%] max-w-[1150px] mx-auto">
            <div className="text-center md:text-left">
              <span className="text-[#c49a4a] text-[10px] font-bold tracking-[2px]">WHO WE SERVE</span>
              <h2 className="text-[36px] sm:text-[46px] lg:text-[58px] font-bold leading-[1.05] tracking-[-2px] mt-3.5 mb-4">
                Trusted across every sector
              </h2>
              <p className="text-[#888] max-w-[650px] text-sm leading-relaxed">
                From single-location shops to multi-branch organisations,
                FasReach scales to however you communicate — via SMS or Voice.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-10">
              <div className="bg-[#1e232b] border border-[#222] rounded-2xl p-7 hover:border-[#705421] hover:-translate-y-1 transition-all">
                <div className="w-12 h-12 rounded-xl bg-[#1d160b] text-[#c49a4a] flex items-center justify-center text-xl mb-4">
                  🏪
                </div>
                <h3 className="text-lg font-semibold text-white mb-2">Businesses &amp; Retailers</h3>
                <p className="text-xs text-[#888] leading-relaxed">
                  Announce sales, restock alerts and order updates directly to your customers' phones via SMS or automated voice.
                </p>
              </div>

              <div className="bg-[#1e232b] border border-[#222] rounded-2xl p-7 hover:border-[#705421] hover:-translate-y-1 transition-all">
                <div className="w-12 h-12 rounded-xl bg-[#1d160b] text-[#c49a4a] flex items-center justify-center text-xl mb-4">
                  🏫
                </div>
                <h3 className="text-lg font-semibold text-white mb-2">Schools &amp; Institutions</h3>
                <p className="text-xs text-[#888] leading-relaxed">
                  Keep parents informed on attendance, fees and school events without printed notices.
                </p>
              </div>

              <div className="bg-[#1e232b] border border-[#222] rounded-2xl p-7 hover:border-[#705421] hover:-translate-y-1 transition-all">
                <div className="w-12 h-12 rounded-xl bg-[#1d160b] text-[#c49a4a] flex items-center justify-center text-xl mb-4">
                  ⛪
                </div>
                <h3 className="text-lg font-semibold text-white mb-2">Churches &amp; NGOs</h3>
                <p className="text-xs text-[#888] leading-relaxed">
                  Send service times, programme changes and outreach updates to your entire congregation or community.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* HOW IT WORKS */}
        <section className="py-20 sm:py-24 bg-[#12151b] border-t border-[#222]" id="how">
          <div className="w-[92%] max-w-[1150px] mx-auto">
            <div className="text-center md:text-left">
              <span className="text-[#c49a4a] text-[10px] font-bold tracking-[2px]">HOW IT WORKS</span>
              <h2 className="text-[36px] sm:text-[46px] lg:text-[58px] font-bold leading-[1.05] tracking-[-2px] mt-3.5 mb-10">
                Sending your first campaign<br />takes minutes
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {[
                { num: '01', title: 'Create an account', desc: 'Sign up free and verify your business or organisation in under two minutes.' },
                { num: '02', title: 'Top up credit', desc: 'Fund your wallet with Mobile Money or card — credit never expires.' },
                { num: '03', title: 'Upload contacts', desc: "Import your contact list or connect FasReach's API to your own system." },
                { num: '04', title: 'Send & track', desc: 'Launch your SMS or Voice campaign and watch delivery reports update in real time.' },
              ].map((step, i) => (
                <div key={i} className="border-t border-[#705421] pt-6 px-4">
                  <span className="text-[#c49a4a] font-bold text-xs">{step.num}</span>
                  <h3 className="text-base font-semibold text-white mt-4 mb-2">{step.title}</h3>
                  <p className="text-xs text-[#888] leading-relaxed">{step.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ SECTION */}
        <section className="py-20 sm:py-24" id="faq">
          <div className="w-[92%] max-w-[1150px] mx-auto">
            <span className="text-[#c49a4a] text-[10px] font-bold tracking-[2px]">FAQ</span>
            <h2 className="text-[36px] sm:text-[46px] lg:text-[58px] font-bold leading-[1.05] tracking-[-2px] mt-3.5 mb-6">
              Common questions
            </h2>

            <div className="max-w-[850px] divide-y divide-[#292929]">
              {faqs.map((item, i) => (
                <div key={i} className="py-4">
                  <button
                    type="button"
                    onClick={() => toggleFaq(i)}
                    className="w-full bg-none border-none text-white flex justify-between items-center py-2 text-left cursor-pointer font-bold text-sm sm:text-base hover:text-[#c49a4a] transition-colors"
                  >
                    <span>{item.q}</span>
                    <span className={`text-[#c49a4a] text-xl transition-transform ${openFaq === i ? 'rotate-45' : ''}`}>
                      +
                    </span>
                  </button>
                  {openFaq === i && (
                    <div className="text-xs sm:text-sm text-[#888] leading-relaxed pt-2 pb-3">
                      {item.a}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SEO TEXT & API INTEGRATIONS MARQUEE */}
        <section className="py-20 bg-[#12151b] border-t border-[#222]">
          <div className="w-[92%] max-w-[1150px] mx-auto">
            <div className="max-w-[900px] mb-14">
              <span className="text-[#c49a4a] text-[10px] font-bold tracking-[2px]">BULK SMS AND VOICE IN GHANA</span>
              <h2 className="text-[32px] sm:text-[42px] font-bold leading-tight tracking-[-1.5px] mt-3 mb-4">
                Affordable Bulk SMS and Voice marketing for Ghanaian businesses
              </h2>
              <p className="text-xs sm:text-sm text-[#888] leading-relaxed mb-4">
                <strong className="text-[#c49a4a]">FasReach</strong> is a Bulk SMS and Voice platform built for businesses,
                schools, churches, NGOs and event organisers across Ghana. Whether
                you're announcing a promotion, sending fee reminders, or keeping a
                congregation informed, FasReach makes it simple to reach thousands
                of people at once via text or automated voice calls.
              </p>
              <p className="text-xs sm:text-sm text-[#888] leading-relaxed">
                With rates from <strong className="text-[#c49a4a]">GH₵{smsRate.toFixed(2)} per SMS</strong> and competitive Voice rates, a{' '}
                <strong className="text-[#c49a4a]">99% delivery rate</strong>, custom Sender/Caller IDs and a full API for
                developers, FasReach is designed to be the most affordable and
                reliable way to send Bulk SMS and Voice messages in Ghana — with no credit expiration
                and no long-term contracts.
              </p>
            </div>

            {/* Integrations Marquee */}
            <div className="pt-6 pb-10">
              <div className="text-center text-xl font-bold text-white mb-6">API Integrations</div>
              <div
                className="relative bg-gradient-to-b from-[#1e232b] to-[#12151b] h-[220px] overflow-hidden rounded-2xl mx-auto max-w-[480px] border border-[#292929]"
                onMouseEnter={() => setIsMarqueePaused(true)}
                onMouseLeave={() => setIsMarqueePaused(false)}
              >
                <div className="marquee-mask absolute inset-0">
                  <div className={`flex flex-col items-center gap-3.5 pt-6 animate-scrollUp ${isMarqueePaused ? 'marquee-paused' : ''}`}>
                    {marqueeItems.map((p, idx) => (
                      <div
                        key={idx}
                        onClick={() => setSelectedPill(idx % platforms.length)}
                        className={`w-[78%] max-w-[380px] h-[68px] rounded-xl flex items-center justify-center gap-2.5 font-bold text-sm sm:text-base cursor-pointer flex-shrink-0 transition-all ${
                          selectedPill === idx % platforms.length
                            ? 'bg-[#c49a4a] text-[#050505] border-2 border-[#e0b85c]'
                            : 'bg-[#b58a3a] text-[#050505] border-2 border-transparent'
                        }`}
                      >
                        <span className="w-6 h-6 flex items-center justify-center">{p.icon}</span>
                        <span>{p.name}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="text-center py-24 sm:py-28 px-5 bg-[#12151b] border-t border-[#222]">
          <div className="w-[92%] max-w-[1150px] mx-auto">
            <span className="text-[#c49a4a] text-[10px] font-bold tracking-[2px]">GET STARTED</span>
            <h2 className="text-[40px] sm:text-[54px] lg:text-[70px] leading-tight font-black tracking-[-2px] sm:tracking-[-3px] my-4">
              Ready to reach<br />
              <span className="text-[#c49a4a]">your audience?</span>
            </h2>
            <p className="text-[#888] text-xs sm:text-sm max-w-[600px] mx-auto mb-8 leading-relaxed">
              Create your free FasReach account today and send your first Bulk SMS or Voice campaign in minutes.
            </p>
            <div className="flex flex-wrap gap-3.5 justify-center">
              <Link
                to="/register"
                className="px-6 py-3 rounded-full font-bold text-xs sm:text-sm bg-[#b58a3a] text-[#050505] hover:bg-[#c49a4a] transition-all shadow-lg shadow-[#b58a3a]/20"
              >
                Create Free Account
              </Link>
              <a
                href="#faq"
                className="px-6 py-3 rounded-full font-bold text-xs sm:text-sm border border-[#555] text-white hover:border-[#b58a3a] hover:text-[#c49a4a] transition-all"
              >
                See FAQ
              </a>
            </div>
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="py-14 sm:py-16 border-t border-[#222] bg-[#0c0e13]">
        <div className="w-[92%] max-w-[1150px] mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-[2fr_1fr] gap-10">
            <div>
              <a href="#home" className="text-2xl font-black flex items-center mb-3">
                <img src="/logo.png" alt="FasReach Bulk SMS Ghana logo" className="h-[30px] w-auto mr-2" onError={(e) => { e.target.src = '/logo.jpg'; }} />
                <span className="text-[#c49a4a]">Fas</span>Reach.
              </a>
              <p className="text-[#777] text-xs max-w-[340px] leading-relaxed mb-4">
                Affordable, reliable Bulk SMS and Voice messaging for businesses, schools, churches and NGOs across Ghana.
              </p>

              {/* Social links */}
              <div className="flex gap-2.5">
                <a
                  href="https://www.facebook.com/profile.php?id=61588708895731"
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Facebook"
                  className="w-9 h-9 rounded-full border border-[#333] flex items-center justify-center text-white hover:text-[#c49a4a] hover:border-[#b58a3a] transition-all"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                    <path d="M15 8.5h2V5h-2c-2.2 0-4 1.8-4 4v2H9v3.5h2V22h3.5v-7.5H17l.7-3.5h-3.2V9c0-.6.4-1 1-1z" />
                  </svg>
                </a>
                <a
                  href="https://www.instagram.com/fasreach_sms?igsh=MW82azhxbHNudHdvdQ=="
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Instagram"
                  className="w-9 h-9 rounded-full border border-[#333] flex items-center justify-center text-white hover:text-[#c49a4a] hover:border-[#b58a3a] transition-all"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                    <rect x="3" y="3" width="18" height="18" rx="5" />
                    <circle cx="12" cy="12" r="4" />
                    <circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none" />
                  </svg>
                </a>
              </div>
            </div>

            {/* Links Columns */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-8">
              <div className="flex flex-col gap-2">
                <p className="text-xs font-bold text-white mb-1">Platform</p>
                <a href="#features" className="text-[#777] text-xs hover:text-[#c49a4a] transition-colors">Features</a>
                <a href="#pricing" className="text-[#777] text-xs hover:text-[#c49a4a] transition-colors">Pricing</a>
                <a href="#how" className="text-[#777] text-xs hover:text-[#c49a4a] transition-colors">How It Works</a>
              </div>

              <div className="flex flex-col gap-2">
                <p className="text-xs font-bold text-white mb-1">Contact</p>
                <a href="https://wa.me/233504706773" target="_blank" rel="noreferrer" className="text-[#777] text-xs hover:text-[#c49a4a] transition-colors">WhatsApp</a>
                <a href="mailto:fasreachsupport@gmail.com" className="text-[#777] text-xs hover:text-[#c49a4a] transition-colors">Email</a>
              </div>

              <div className="flex flex-col gap-2">
                <p className="text-xs font-bold text-white mb-1">Legal</p>
                <Link to="/privacy" className="text-[#777] text-xs hover:text-[#c49a4a] transition-colors">Privacy policy</Link>
                <Link to="/terms" className="text-[#777] text-xs hover:text-[#c49a4a] transition-colors">Terms</Link>
              </div>
            </div>
          </div>

          <div className="border-t border-[#222] mt-12 pt-6 flex flex-col sm:flex-row justify-between items-center gap-3 text-[10px] text-[#666]">
            <span>© Copyright {new Date().getFullYear()} | FasReach. | All rights reserved.</span>
            <span>Accra Ghana 🇬🇭</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
