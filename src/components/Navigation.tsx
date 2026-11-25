import { useState, useEffect, useRef } from "react";
import { Menu, X, Sun, Moon, GraduationCap, RefreshCw, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate, useLocation } from "react-router-dom";
import { useTheme } from "@/context/useTheme";
import ProfileSwitcher from "@/components/ProfileSwitcher";
import {
  restartOnboardingTour,
  isCookieConsentResolved,
  COOKIE_CONSENT_RESOLVED_EVENT,
} from "@/lib/onboarding";

const GET_STARTED_ITEMS = [
  { label: "Family Workshops", hint: "Guided sessions for the whole family", href: "/workshop", soon: false },
  { label: "Desktop App", hint: "Early access — OS-level enforcement", href: "/desktop", soon: false },
  { label: "Chapters Content Pack", hint: "Curated stories and lessons", href: "", soon: true },
];

export const Navigation = () => {
  const [isOpen, setIsOpen] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [getStartedOpen, setGetStartedOpen] = useState(false);
  const getStartedRef = useRef<HTMLDivElement>(null);
  // Drives the replay button's label: while the cookie choice is outstanding
  // the tour is queued rather than shown, so say so instead of looking dead.
  const [consentPending, setConsentPending] = useState(
    () => !isCookieConsentResolved(),
  );

  useEffect(() => {
    const sync = () => setConsentPending(!isCookieConsentResolved());
    window.addEventListener(COOKIE_CONSENT_RESOLVED_EVENT, sync);
    return () => window.removeEventListener(COOKIE_CONSENT_RESOLVED_EVENT, sync);
  }, []);

  useEffect(() => {
    const onDown = (event: MouseEvent) => {
      if (getStartedRef.current && !getStartedRef.current.contains(event.target as Node)) {
        setGetStartedOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  const replayTourTitle = consentPending
    ? "Replay tour (after you answer the cookie prompt)"
    : "Replay tour";

  const toggleMenu = () => setIsOpen(!isOpen);

  const handleNavClick = (href: string) => {
    setIsOpen(false);
    if (href.startsWith('#')) {
      const id = href.substring(1);
      if (location.pathname !== '/') {
        navigate('/#' + id);
      } else {
        const element = document.getElementById(id);
        if (element) {
          element.scrollIntoView({ behavior: 'smooth' });
        }
      }
    } else {
      navigate(href);
    }
  };

  const navItems = [
    { label: "About", href: "#about" },
    { label: "Resources", href: "#resources" },
    { label: "Support", href: "#support" },
    { label: "Blog", href: "/blog" },
    { label: "Commitments", href: "/family-commitments" },
    { label: "Contact", href: "#contact" },
  ];

  return (
    <nav className="fixed top-0 w-full z-50 bg-white/10 dark:bg-black/10 backdrop-blur-md border-b border-border transition-all duration-300">
      <div className="container mx-auto px-6 py-2">
        <div className="flex items-center justify-between">
          <button onClick={() => handleNavClick('#home')} className="flex items-center space-x-2 group">
            <img src="/dg-logo.png" alt="DigitalGuard" className="h-8 w-8 rounded-md object-contain group-hover:scale-110 transition-transform duration-300" />
            <span className="text-2xl font-black text-foreground tracking-tight uppercase">DigitalGuard</span>
          </button>
          
          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center space-x-8">
            {navItems.filter(item => item.label !== "Blog").map((item) => (
              <button 
                key={item.label}
                onClick={() => handleNavClick(item.href)} 
                className="text-xs font-black text-muted-foreground hover:text-foreground transition-all uppercase tracking-widest"
              >
                {item.label}
              </button>
            ))}
            
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              className="text-foreground hover:bg-muted rounded-full transition-colors"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </Button>

            <Button
              variant="ghost"
              size="icon"
              onClick={() => {
                restartOnboardingTour(navigate)
              }}
              className={`text-foreground hover:bg-muted rounded-full transition-colors ${
                location.pathname !== "/" ? "hidden" : ""
              }`}
              aria-label="Replay onboarding tour"
              title={replayTourTitle}
            >
              <RefreshCw className="h-5 w-5" />
            </Button>

            <div className="flex items-center space-x-2">
              <ProfileSwitcher />
              <div className="relative" ref={getStartedRef}>
                <Button
                  onClick={() => setGetStartedOpen((open) => !open)}
                  aria-haspopup="menu"
                  aria-expanded={getStartedOpen}
                  className="bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white font-black shadow-xl shadow-green-500/20 transition-all duration-300 rounded-xl"
                >
                  Get Started
                  <ChevronDown className={`ml-1.5 h-4 w-4 transition-transform ${getStartedOpen ? "rotate-180" : ""}`} />
                </Button>
                {getStartedOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 top-full mt-2 w-64 rounded-2xl border-2 border-border bg-white/95 dark:bg-black/95 backdrop-blur-xl p-1.5 shadow-2xl z-50"
                  >
                    {GET_STARTED_ITEMS.map((item) =>
                      item.soon ? (
                        <div
                          key={item.label}
                          className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl opacity-60 cursor-not-allowed"
                        >
                          <div>
                            <div className="text-sm font-bold text-foreground">{item.label}</div>
                            <div className="text-[11px] text-muted-foreground font-medium">{item.hint}</div>
                          </div>
                          <span className="shrink-0 text-[9px] font-black uppercase tracking-widest text-muted-foreground bg-white/10 px-2 py-0.5 rounded-full">
                            Soon
                          </span>
                        </div>
                      ) : (
                        <button
                          key={item.label}
                          role="menuitem"
                          onClick={() => {
                            setGetStartedOpen(false);
                            navigate(item.href);
                          }}
                          className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-muted transition-colors"
                        >
                          <div className="text-sm font-bold text-foreground">{item.label}</div>
                          <div className="text-[11px] text-muted-foreground font-medium">{item.hint}</div>
                        </button>
                      ),
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Mobile Menu Button */}
          <div className="md:hidden flex items-center space-x-2 sm:space-x-3">
            <ProfileSwitcher />
            <Button
              variant="ghost"
              size="icon"
              onClick={() => {
                restartOnboardingTour(navigate)
              }}
              className={`text-foreground hover:text-white hover:bg-white/10 rounded-full transition-colors ${
                location.pathname !== "/" ? "hidden" : ""
              }`}
              aria-label="Replay onboarding tour"
              title={replayTourTitle}
            >
              <RefreshCw className="h-5 w-5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              className="text-foreground hover:text-white hover:bg-white/10 rounded-full transition-colors"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </Button>
            
            <button 
              onClick={toggleMenu}
              className="text-foreground hover:text-white focus:outline-none"
              aria-label="Toggle menu"
            >
              {isOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu Overlay */}
        {isOpen && (
          <div className="md:hidden absolute top-full left-0 w-full bg-white dark:bg-black/95 backdrop-blur-xl border-b border-border shadow-2xl animate-in slide-in-from-top-5 duration-300">
            <div className="flex flex-col space-y-4 p-6">
              <button 
                onClick={() => handleNavClick('#home')} 
                className="text-left text-lg text-foreground hover:text-green-600 dark:hover:text-green-400 transition-colors font-bold uppercase tracking-wider"
              >
                Home
              </button>
              {navItems.filter(item => item.label !== "Blog").map((item) => (
                <button 
                  key={item.label}
                  onClick={() => handleNavClick(item.href)} 
                  className="text-left text-lg text-foreground hover:text-green-600 dark:hover:text-green-400 transition-colors font-bold uppercase tracking-wider"
                >
                  {item.label}
                </button>
              ))}
              <div className="pt-2">
                <ProfileSwitcher />
              </div>
              <div className="pt-2 space-y-1">
                <div className="px-3 pb-1 text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                  Get Started
                </div>
                {GET_STARTED_ITEMS.map((item) =>
                  item.soon ? (
                    <div
                      key={item.label}
                      className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl opacity-60"
                    >
                      <div>
                        <div className="text-base font-bold text-foreground">{item.label}</div>
                        <div className="text-xs text-muted-foreground font-medium">{item.hint}</div>
                      </div>
                      <span className="shrink-0 text-[9px] font-black uppercase tracking-widest text-muted-foreground bg-white/10 px-2 py-0.5 rounded-full">
                        Soon
                      </span>
                    </div>
                  ) : (
                    <button
                      key={item.label}
                      onClick={() => handleNavClick(item.href)}
                      className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-muted transition-colors"
                    >
                      <div className="text-base font-bold text-foreground">{item.label}</div>
                      <div className="text-xs text-muted-foreground font-medium">{item.hint}</div>
                    </button>
                  ),
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </nav>
  );
};
