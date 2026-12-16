"use client";

import Link from "next/link";
import Image from "next/image";
import { useState, useEffect } from "react";
import { ArrowRight, ChevronDown, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { isOptimizableImage } from "@/lib/imageUtils";
import { trackEvent } from "@/lib/analytics";

import type { HeroSlide, Stats as StatType } from "@/lib/types";
import { resolveCTA, resolveCTAHref } from "@/lib/cta";

interface HeroProps {
  initialSlides?: HeroSlide[];
  initialStats?: StatType[];
  settings?: any;
}

const fallbackHeroImages = [
  "https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=1400&q=75",
  "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1400&q=75",
  "https://images.unsplash.com/photo-1590381105924-c72589b9ef3f?auto=format&fit=crop&w=1400&q=75"
];

const defaultSlides: HeroSlide[] = [
  {
    id: "default-1",
    title: "ENGINEERING LANDMARKS. DELIVERING EXCELLENCE.",
    subtitle: "Turnkey Civil Engineering, Structural Design, and Modern Construction Infrastructure across Rajasthan.",
    tagline: "Hindustan Projects (HiPRO) · Est. 2019",
    image: "https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=1400&q=75",
    order: 1,
    active: true
  },
  {
    id: "default-2",
    title: "ARCHITECTURAL MASTERY & PRECISION EXECUTION",
    subtitle: "Creating state-of-the-art commercial complexes, residential projects, and industrial facilities in Bhilwara.",
    tagline: "Engineering · Construction · Infrastructure",
    image: "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1400&q=75",
    order: 2,
    active: true
  },
  {
    id: "default-3",
    title: "SUSTAINABLE INFRASTRUCTURE FOR THE FUTURE",
    subtitle: "Pioneering smart construction methodologies, quality materials, and transparent project execution.",
    tagline: "Building Tomorrow, Today",
    image: "https://images.unsplash.com/photo-1590381105924-c72589b9ef3f?auto=format&fit=crop&w=1400&q=75",
    order: 3,
    active: true
  }
];

const defaultStats: StatType[] = [
  { id: "1", label: "Years Experience", value: "8+", icon: "History", order: 1 },
  { id: "2", label: "Projects Completed", value: "150+", icon: "Building", order: 2 },
  { id: "3", label: "Team Members", value: "30+", icon: "Users", order: 3 },
  { id: "4", label: "Client Satisfaction", value: "85%", icon: "Award", order: 4 }
];


function cleanHeroText(text: string = ""): string {
  if (!text) return "";
  return text
    .replace(/IDEA TO EXCUTION/gi, "IDEA TO EXECUTION")
    .replace(/EXCUTION/gi, "EXECUTION")
    .replace(/all services provide by us/gi, "Engineering · Construction · Infrastructure")
    .replace(/we povide all constrution services/gi, "We provide turnkey civil construction, surveying, and architectural services")
    .replace(/constrution/gi, "construction")
    .replace(/povide/gi, "provide");
}

function formatHeroTitle(title: string) {
  if (!title) return "";
  if (title.includes("<span")) {
    return <span dangerouslySetInnerHTML={{ __html: title }} />;
  }
  const words = title.split(" ");
  if (words.length <= 2) {
    return title;
  }
  const midIdx = Math.floor(words.length / 2);
  return (
    <>
      {words.slice(0, midIdx).join(" ")}{" "}
      <span className="font-serif italic font-normal text-construction-red normal-case drop-shadow-lg">
        {words[midIdx]}
      </span>{" "}
      {words.slice(midIdx + 1).join(" ")}
    </>
  );
}

export default function Hero({ initialSlides = [], initialStats = [], settings }: HeroProps) {
  const [slides, setSlides] = useState<HeroSlide[]>(
    initialSlides && initialSlides.length > 0 ? initialSlides : defaultSlides
  );
  const [stats, setStats] = useState<StatType[]>(
    initialStats && initialStats.length > 0 ? initialStats : defaultStats
  );
  const [currentSlide, setCurrentSlide] = useState(0);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Dynamic CMS CTA Resolution
  const ctaPrimary = resolveCTA(settings, "home_hero_primary");
  const ctaSecondary = resolveCTA(settings, "home_hero_secondary");

  // Quote Form State
  const [quoteForm, setQuoteForm] = useState({
    name: "",
    email: "",
    phone: "",
    service: "",
    customInquiry: "",
  });
  const [quoteStatus, setQuoteStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [quoteError, setQuoteError] = useState("");

  const handleQuoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setQuoteStatus("loading");
    setQuoteError("");

    try {
      const serviceLabelMap: Record<string, string> = {
        architecture: "Architecture Planning",
        construction: "Civil Construction Services",
        surveying: "Surveying & Site Measurements",
        interior: "Interior & Exterior Design",
        other: "Other Inquiry",
      };

      const chosenServiceLabel = serviceLabelMap[quoteForm.service] || quoteForm.service || "General Inquiry";
      const finalMessage =
        quoteForm.service === "other" && quoteForm.customInquiry.trim()
          ? `[Custom Requirement / Other Inquiry]: ${quoteForm.customInquiry.trim()}`
          : `Quick quote requested from Hero section for: ${chosenServiceLabel}.`;

      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: quoteForm.name.trim(),
          email: quoteForm.email.trim(),
          phone: quoteForm.phone.trim(),
          service: chosenServiceLabel,
          message: finalMessage,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to submit quote request.");
      }

      setQuoteStatus("success");
      trackEvent("generate_lead", {
        form_id: "hero_quote_form",
        service_category: chosenServiceLabel,
      });
    } catch (err: any) {
      console.error("Hero quote submission failed:", err);
      setQuoteStatus("error");
      setQuoteError(err.message || "Failed to submit quote request. Please try again.");
    }
  };

  const handleResetQuote = () => {
    setQuoteForm({
      name: "",
      email: "",
      phone: "",
      service: "",
      customInquiry: "",
    });
    setQuoteStatus("idle");
    setQuoteError("");
  };

  useEffect(() => {
    if (initialSlides && initialSlides.length > 0) {
      setSlides(initialSlides);
    }
  }, [initialSlides]);

  useEffect(() => {
    if (initialStats && initialStats.length > 0) {
      setStats(initialStats);
    }
  }, [initialStats]);

  useEffect(() => {
    const fetchSlides = async () => {
      if (initialSlides && initialSlides.length > 0) return;
      try {
        const res = await fetch("/api/hero");
        if (!res.ok) return;
        const json = await res.json();
        if (json.success && Array.isArray(json.data) && json.data.length > 0) {
          setSlides(json.data.filter((s: HeroSlide) => s.active !== false));
        }
      } catch (err) {
        console.error("Failed to load hero slides:", err);
      }
    };
    
    const fetchStats = async () => {
      if (initialStats && initialStats.length > 0) return;
      try {
        const res = await fetch("/api/stats");
        if (!res.ok) return;
        const json = await res.json();
        if (json.success && Array.isArray(json.data) && json.data.length > 0) {
          setStats(json.data);
        }
      } catch (err) {
        console.error("Failed to load stats:", err);
      }
    };

    fetchSlides();
    fetchStats();
  }, [initialSlides, initialStats]);

  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [slides.length]);

  const activeSlideList = slides.length > 0 ? slides : defaultSlides;
  const activeSlide = activeSlideList[currentSlide] || activeSlideList[0] || defaultSlides[0];

  return (
    <section id="section-hero" className="relative min-h-[100dvh] bg-black flex items-center justify-center overflow-hidden">
      
      {/* Background Images Slider */}
      <div className="absolute inset-0 z-0 bg-slate-950">
        {activeSlideList.map((slide, idx) => {
          const validImg = slide.image && slide.image.trim() !== "" 
            ? slide.image 
            : fallbackHeroImages[idx % fallbackHeroImages.length];

          return (
            <div 
              key={slide.id || idx}
              className={`absolute inset-0 transition-opacity duration-[1500ms] ease-in-out ${
                idx === currentSlide ? "opacity-100 z-10" : "opacity-0 z-0"
              }`}
            >
              <Image
                src={validImg}
                alt={slide.title || "Construction Project"}
                priority={idx === 0}
                loading={idx === 0 ? "eager" : "lazy"}
                fill
                sizes="100vw"
                quality={75}
                unoptimized={!isOptimizableImage(validImg)}
                className={`object-cover object-center transition-transform duration-[10000ms] ${
                  idx === currentSlide ? "scale-105" : "scale-100"
                }`}
              />
              {/* Cinematic Gradient Overlay (Text readable while image stays clearly visible) */}
              <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/45 to-black/20" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-black/40" />
            </div>
          );
        })}
        {/* Blueprint Vector Grid Overlay Pattern */}
        <div 
          className="absolute inset-0 opacity-20 z-10 pointer-events-none mix-blend-overlay"
          style={{
            backgroundImage: `radial-gradient(circle at 1px 1px, rgba(255,255,255,0.4) 1px, transparent 0)`,
            backgroundSize: '32px 32px'
          }}
        />
      </div>

      <div className="relative z-20 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center h-full pt-24 sm:pt-32 pb-20 sm:pb-24">
        <div className="w-full grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          
          <div className={`lg:col-span-7 xl:col-span-8 ${currentSlide > 0 ? "animate-fade-in" : ""} relative min-w-0`}>
            {/* Decorative line */}
            <div className="absolute -left-8 top-12 bottom-12 w-[1px] bg-gradient-to-b from-transparent via-white/20 to-transparent hidden lg:block" />
            
            {/* Badge */}
            <div className="inline-flex items-center gap-2.5 sm:gap-3 bg-white/5 border border-white/10 rounded-full px-3.5 sm:px-5 py-1.5 sm:py-2 mb-5 sm:mb-8 max-w-full backdrop-blur-md shadow-lg shadow-black/20">
              <span className="relative flex h-2.5 w-2.5 sm:h-3 sm:w-3 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-construction-red opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 sm:h-3 sm:w-3 bg-construction-red"></span>
              </span>
              <span className="text-[11px] sm:text-[13px] text-white font-bold uppercase tracking-[0.12em] sm:tracking-[0.2em] truncate">
                {cleanHeroText(activeSlide.tagline)}
              </span>
            </div>

            {/* Headline */}
            <div className="min-h-[110px] sm:min-h-[160px] md:min-h-[200px]">
              <h1 
                key={`title-${currentSlide}`} 
                className={`text-3xl sm:text-5xl md:text-6xl lg:text-7xl xl:text-[80px] font-bold text-white leading-[1.08] sm:leading-[1.05] mb-4 sm:mb-6 font-display tracking-tighter ${currentSlide > 0 ? "animate-fade-up" : ""} drop-shadow-2xl`}
              >
                {formatHeroTitle(cleanHeroText(activeSlide.title))}
              </h1>
              
              <p 
                key={`desc-${currentSlide}`}
                className={`text-base sm:text-lg md:text-xl text-slate-200 max-w-2xl font-light leading-relaxed ${currentSlide > 0 ? "animate-fade-up" : ""} border-l-2 border-construction-red pl-4 sm:pl-6`}
                style={currentSlide > 0 ? { animationDelay: "0.2s" } : undefined}
              >
                {cleanHeroText(activeSlide.subtitle)}
              </p>
            </div>

            {/* CTA buttons */}
            <div className={`flex flex-col sm:flex-row gap-3.5 sm:gap-5 mt-7 sm:mt-10 ${currentSlide > 0 ? "animate-fade-up" : ""}`} style={currentSlide > 0 ? { animationDelay: "0.4s" } : undefined}>
              {ctaPrimary?.enabled !== false && (
                <Link
                  href={ctaPrimary ? resolveCTAHref(ctaPrimary) : "/contact"}
                  target={ctaPrimary?.openNewTab ? "_blank" : undefined}
                  rel={ctaPrimary?.openNewTab ? "noopener noreferrer" : undefined}
                  className="group relative inline-flex items-center justify-center gap-3 bg-construction-red text-white font-bold px-8 py-4 rounded-none text-[15px] transition-all uppercase tracking-widest shadow-[0_0_40px_-10px_rgba(220,38,38,0.5)] hover:shadow-[0_0_60px_-15px_rgba(220,38,38,0.7)] overflow-hidden"
                >
                  <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-out" />
                  <span className="relative">{ctaPrimary?.label ?? "Start Your Project"}</span>
                  <ArrowRight className="w-5 h-5 relative group-hover:translate-x-2 transition-transform duration-300" />
                </Link>
              )}
              {ctaSecondary?.enabled !== false && (
                <Link
                  href={ctaSecondary ? resolveCTAHref(ctaSecondary) : "/projects"}
                  target={ctaSecondary?.openNewTab ? "_blank" : undefined}
                  rel={ctaSecondary?.openNewTab ? "noopener noreferrer" : undefined}
                  className="group inline-flex items-center justify-center gap-2 bg-transparent border border-white/30 hover:border-white hover:bg-white text-white hover:text-black font-bold px-8 py-4 rounded-none text-[15px] transition-all duration-300 uppercase tracking-widest backdrop-blur-sm"
                >
                  {ctaSecondary?.label ?? "View Portfolio"}
                </Link>
              )}
            </div>
          </div>

          <div className="hidden lg:block lg:col-span-5 xl:col-span-4 animate-fade-in relative z-20" style={{ animationDelay: "0.5s" }}>
            <div className="bg-black/50 backdrop-blur-2xl p-8 lg:p-9 border border-white/10 shadow-2xl relative rounded-3xl overflow-hidden group">
              {/* Glass reflection */}
              <div className="absolute inset-0 bg-gradient-to-tr from-white/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none" />
              
              <h3 className="text-2xl lg:text-3xl text-white font-display font-bold mb-2 tracking-tight">Request A Quote</h3>
              <p className="text-slate-400 text-[14px] mb-6 font-light leading-relaxed">Fill out the form below to get a free estimate.</p>
              
              {quoteStatus === "success" ? (
                <div className="py-8 text-center space-y-4 animate-fade-in">
                  <div className="w-16 h-16 bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 rounded-full flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/20">
                    <CheckCircle2 className="w-8 h-8" />
                  </div>
                  <div>
                    <h4 className="text-2xl font-bold text-white mb-1 tracking-tight">Thank You!</h4>
                    <p className="text-emerald-400 font-semibold text-xs uppercase tracking-wider mb-2">Quote Request Received</p>
                    <p className="text-slate-300 text-sm leading-relaxed max-w-xs mx-auto">
                      We have received your inquiry. Our engineering & estimating team will review your requirements and reach out to you within 24 hours.
                    </p>
                  </div>
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={handleResetQuote}
                      className="inline-flex items-center justify-center px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-white bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl transition-all shadow-md hover:shadow-lg"
                    >
                      Submit Another Request
                    </button>
                  </div>
                </div>
              ) : (
                <form className="space-y-4" onSubmit={handleQuoteSubmit}>
                  {quoteStatus === "error" && quoteError && (
                    <div className="p-3 bg-red-500/20 border border-red-500/40 rounded-xl text-red-200 text-xs flex items-start gap-2.5">
                      <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                      <span>{quoteError}</span>
                    </div>
                  )}

                  <div className="relative">
                    <label htmlFor="hero-quote-name" className="sr-only">
                      Full Name *
                    </label>
                    <input 
                      type="text" 
                      id="hero-quote-name"
                      name="name"
                      autoComplete="name"
                      placeholder="Full Name *" 
                      aria-label="Full Name"
                      value={quoteForm.name}
                      onChange={(e) => setQuoteForm((prev) => ({ ...prev, name: e.target.value }))}
                      className="w-full bg-white/5 border border-white/10 text-white px-5 py-3 text-[14px] focus:outline-none focus:border-construction-red focus:bg-white/10 transition-colors rounded-xl placeholder:text-slate-500" 
                      required
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="relative">
                      <label htmlFor="hero-quote-email" className="sr-only">
                        Email Address *
                      </label>
                      <input 
                        type="email" 
                        id="hero-quote-email"
                        name="email"
                        autoComplete="email"
                        placeholder="Email Address *" 
                        aria-label="Email Address"
                        value={quoteForm.email}
                        onChange={(e) => setQuoteForm((prev) => ({ ...prev, email: e.target.value }))}
                        className="w-full bg-white/5 border border-white/10 text-white px-4 py-3 text-[14px] focus:outline-none focus:border-construction-red focus:bg-white/10 transition-colors rounded-xl placeholder:text-slate-500" 
                        required
                      />
                    </div>
                    <div className="relative">
                      <label htmlFor="hero-quote-phone" className="sr-only">
                        Phone Number
                      </label>
                      <input 
                        type="tel" 
                        id="hero-quote-phone"
                        name="phone"
                        autoComplete="tel"
                        placeholder="Phone Number" 
                        aria-label="Phone Number"
                        value={quoteForm.phone}
                        onChange={(e) => setQuoteForm((prev) => ({ ...prev, phone: e.target.value }))}
                        className="w-full bg-white/5 border border-white/10 text-white px-4 py-3 text-[14px] focus:outline-none focus:border-construction-red focus:bg-white/10 transition-colors rounded-xl placeholder:text-slate-500" 
                      />
                    </div>
                  </div>

                  <div className="relative">
                    <label htmlFor="hero-quote-service" className="sr-only">
                      Select Construction or Planning Service *
                    </label>
                    <select 
                      id="hero-quote-service"
                      name="service"
                      value={quoteForm.service}
                      aria-label="Select Construction or Planning Service"
                      onChange={(e) => setQuoteForm((prev) => ({ ...prev, service: e.target.value }))}
                      className="w-full bg-white/5 border border-white/10 text-slate-200 px-5 py-3 pr-10 text-[14px] focus:outline-none focus:border-construction-red focus:bg-white/10 transition-colors rounded-xl appearance-none cursor-pointer"
                      required
                    >
                      <option value="" className="text-black bg-white">Select a Service *</option>
                      <option value="architecture" className="text-black bg-white">Architecture Planning</option>
                      <option value="construction" className="text-black bg-white">Civil Construction Services</option>
                      <option value="surveying" className="text-black bg-white">Surveying & Site Measurements</option>
                      <option value="interior" className="text-black bg-white">Interior & Exterior Design</option>
                      <option value="other" className="text-black bg-white">Other Inquiry</option>
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-400 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>

                  {/* Dynamic Custom Inquiry Text Box when "other" is selected */}
                  {quoteForm.service === "other" && (
                    <div className="relative animate-fade-in space-y-1.5">
                      <label htmlFor="hero-quote-custom-inquiry" className="block text-[12px] font-semibold text-slate-300 uppercase tracking-wider">
                        Specify Your Requirement <span className="text-construction-red">*</span>
                      </label>
                      <textarea
                        id="hero-quote-custom-inquiry"
                        name="customInquiry"
                        rows={3}
                        placeholder="Please describe your specific requirement or project inquiry..."
                        aria-label="Specific Project Requirement"
                        value={quoteForm.customInquiry}
                        onChange={(e) => setQuoteForm((prev) => ({ ...prev, customInquiry: e.target.value }))}
                        className="w-full bg-white/10 border-2 border-construction-red text-white px-4 py-2.5 text-[14px] focus:outline-none focus:ring-2 focus:ring-construction-red/40 rounded-xl placeholder:text-slate-400 resize-none transition-all shadow-[0_0_15px_rgba(220,38,38,0.25)]"
                        required
                        autoFocus
                      />
                    </div>
                  )}

                  <button 
                    type="submit" 
                    disabled={quoteStatus === "loading"}
                    className="w-full bg-white hover:bg-slate-100 disabled:opacity-70 disabled:cursor-not-allowed text-black font-bold py-3.5 px-4 transition-all uppercase tracking-widest text-[13px] mt-2 rounded-xl shadow-xl hover:shadow-2xl hover:-translate-y-0.5 flex items-center justify-center gap-2"
                  >
                    {quoteStatus === "loading" ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin text-black" />
                        <span>Submitting...</span>
                      </>
                    ) : (
                      <span>Get Quote Now</span>
                    )}
                  </button>
                </form>
              )}
            </div>
          </div>

        </div>
      </div>

      {/* Slide Indicators */}
      <div className="absolute bottom-8 sm:bottom-16 lg:bottom-40 left-0 right-0 z-30 flex justify-center gap-4">
        {slides.map((_, idx) => (
          <button
            key={idx}
            onClick={() => setCurrentSlide(idx)}
            className={`group relative flex items-center justify-center transition-all ${
              idx === currentSlide ? "w-16" : "w-8 hover:w-12"
            }`}
            aria-label={`Go to slide ${idx + 1}`}
          >
            <div className={`h-1.5 w-full rounded-full transition-all duration-500 ${
              idx === currentSlide ? "bg-construction-red" : "bg-white/30 group-hover:bg-white/60"
            }`} />
          </button>
        ))}
      </div>

      {/* Stats bar */}
      <div className="absolute bottom-0 left-0 right-0 z-30 hidden lg:block bg-gradient-to-t from-black via-black/80 to-transparent pt-12 pb-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-4 gap-8 divide-x divide-white/10">
            {stats.slice(0, 4).map((s, i) => (
              <div key={s.id || i} className="pl-8 first:pl-0 text-left animate-fade-in" style={{ animationDelay: `${0.6 + i * 0.1}s` }}>
                <div className="text-4xl font-bold text-white font-display mb-2 tracking-tight">{s.value}</div>
                <div className="text-[12px] text-slate-400 font-bold uppercase tracking-widest">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

    </section>
  );
}
