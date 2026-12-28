import React, { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  ArrowUpRight,
  Calendar,
  Camera,
  CheckSquare,
  ChevronRight,
  Code2,
  Download,
  FileCode2,
  FileText,
  FolderOpen,
  Grid,
  Image as ImageIcon,
  Keyboard,
  Lock,
  Mail,
  MapPin,
  MessageSquare,
  MessagesSquare,
  Palette,
  Phone,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Users,
  Zap,
} from "lucide-react";
import { BrandLogo } from "../common/BrandLogo";
import { ParachuteThreeCanvas } from "./ParachuteThreeCanvas";

gsap.registerPlugin(ScrollTrigger);

interface SkyDiveLandingPageProps {
  onLaunchPreview: () => void;
}

const APP_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Notes: FileText,
  Tasks: CheckSquare,
  "Artifact Studio": Code2,
  Files: FolderOpen,
  Phone: Phone,
  Messages: MessageSquare,
  Conversations: MessagesSquare,
  Contacts: Users,
  Gmail: Mail,
  Calendar: Calendar,
  Maps: MapPin,
  "Play Store": ShoppingBag,
  Camera: Camera,
  Gallery: ImageIcon,
  "Theme UI": Palette,
  Settings: Settings,
};

const AI_PROVIDERS = [
  {
    name: "Gemini",
    role: "Primary Routing",
    capability: "Native tool calling, fast task routing, and live context awareness.",
  },
  {
    name: "OpenAI",
    role: "Connected Adapter",
    capability: "Structured actions across notes, tasks, files, and launcher controls.",
  },
  {
    name: "Claude",
    role: "Connected Adapter",
    capability: "Thoughtful drafting, note synthesis, and document editing workflows.",
  },
  {
    name: "DeepSeek",
    role: "Connected Adapter",
    capability: "Fast reasoning linked seamlessly to the same launcher environment.",
  },
];

const SECURITY_PILLARS = [
  {
    title: "Zero Embedded Secrets",
    description:
      "Private credentials and AI provider keys are never packaged inside the Android app binary.",
    Icon: Lock,
  },
  {
    title: "Permission-Gated Actions",
    description:
      "Camera, contacts, location, and notifications remain strictly opt-in under your control.",
    Icon: ShieldCheck,
  },
  {
    title: "Lightweight & Native",
    description:
      "Hardware-accelerated shell with shrunk resources and offline local asset loading for fast startup.",
    Icon: Zap,
  },
];

const WALLPAPER_SHOWCASE = [
  {
    id: "lake",
    label: "Mirror Lake",
    src: "/assets/aistudio/image_0f51be5c.png",
    caption: "Horizon stillness tuned for minimal clock contrast",
  },
  {
    id: "ridge",
    label: "Solitary Ridge",
    src: "/assets/aistudio/image_c401265d.png",
    caption: "High-contrast sky separation for clean status icons",
  },
  {
    id: "wave",
    label: "Layered Wave",
    src: "/assets/aistudio/image_4a00774e.png",
    caption: "Sculpted monochrome contours with matte shadow falloff",
  },
  {
    id: "dunes",
    label: "Sand Ripples",
    src: "/assets/aistudio/image_c8975297.png",
    caption: "Fine tonal grain framed with custom focal positioning",
  },
  {
    id: "grass",
    label: "Storm Meadow",
    src: "/assets/aistudio/image_d61069b5.png",
    caption: "Deep obsidian cloud canopy behind light monochrome widgets",
  },
];

const DRAWER_GROUPS = [
  {
    title: "Workspace",
    apps: ["Notes", "Tasks", "Artifact Studio", "Files"],
  },
  {
    title: "Communication",
    apps: ["Phone", "Messages", "Conversations", "Contacts"],
  },
  {
    title: "Google & Web",
    apps: ["Gmail", "Calendar", "Maps", "Play Store"],
  },
  {
    title: "System & Tools",
    apps: ["Camera", "Gallery", "Theme UI", "Settings"],
  },
];

type DrawerSortMode = "groups" | "az" | "used" | "recent";

const ALL_DRAWER_APPS_MOST_USED = [
  "Notes",
  "Conversations",
  "Messages",
  "Gmail",
  "Artifact Studio",
  "Tasks",
  "Phone",
  "Maps",
  "Calendar",
  "Gallery",
  "Files",
  "Camera",
  "Contacts",
  "Play Store",
  "Theme UI",
  "Settings",
];

const ALL_DRAWER_APPS_RECENT = [
  "Artifact Studio",
  "Conversations",
  "Notes",
  "Settings",
  "Camera",
  "Maps",
  "Messages",
  "Tasks",
  "Gmail",
  "Files",
  "Calendar",
  "Theme UI",
  "Phone",
  "Gallery",
  "Contacts",
  "Play Store",
];

export const SkyDiveLandingPage: React.FC<SkyDiveLandingPageProps> = ({
  onLaunchPreview,
}) => {
  const pageRef = useRef<HTMLDivElement | null>(null);
  const [drawerSort, setDrawerSort] = useState<DrawerSortMode>("groups");
  const [activeWallpaperId, setActiveWallpaperId] = useState<string>("lake");
  const [apkBusy, setApkBusy] = useState(false);
  const [apkNotice, setApkNotice] = useState<string | null>(null);
  const [apkMeta, setApkMeta] = useState<{
    available: boolean;
    sizeBytes?: number;
  }>({ available: false });

  useEffect(() => {
    let active = true;
    fetch("/api/apk/latest")
      .then((r) => (r.ok ? r.json() : { available: false }))
      .then((data: { available?: boolean; sizeBytes?: number }) => {
        if (active && data.available) {
          setApkMeta({ available: true, sizeBytes: data.sizeBytes });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleDownloadApk = async () => {
    if (apkBusy) return;
    setApkNotice(null);
    setApkBusy(true);
    try {
      const res = await fetch("/api/apk/latest");
      const data = (await res.json().catch(() => ({ available: false }))) as {
        available?: boolean;
        downloadUrl?: string;
      };
      if (data.available && data.downloadUrl) {
        const a = document.createElement("a");
        a.href = data.downloadUrl;
        a.download = "SkyDive.apk";
        document.body.appendChild(a);
        a.click();
        a.remove();
      } else {
        setApkNotice(
          "The latest Android package is being prepared. You can try the live preview now."
        );
      }
    } catch {
      setApkNotice("Unable to reach the download server right now.");
    } finally {
      setApkBusy(false);
    }
  };

  // Interactive cursor-glide keypad preview state
  const sampleText = "Meet at 4pm to finalize the SkyDive notes.";
  const [caretIndex, setCaretIndex] = useState<number>(18);
  const [isGliding, setIsGliding] = useState(false);
  const dragStartRef = useRef<{ x: number; moved: number } | null>(null);

  const activeWallpaper =
    WALLPAPER_SHOWCASE.find((w) => w.id === activeWallpaperId) ?? WALLPAPER_SHOWCASE[0];

  const sortedFlatApps = React.useMemo(() => {
    if (drawerSort === "az") {
      return [...ALL_DRAWER_APPS_MOST_USED].sort((a, b) => a.localeCompare(b));
    }
    if (drawerSort === "used") return ALL_DRAWER_APPS_MOST_USED;
    if (drawerSort === "recent") return ALL_DRAWER_APPS_RECENT;
    return [];
  }, [drawerSort]);

  useEffect(() => {
    const root = pageRef.current;
    if (!root) return;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (prefersReducedMotion) return;

    const ctx = gsap.context(() => {
      // Hero entrance choreography (above-the-fold, runs immediately on mount)
      gsap.from(".sd-hero-reveal", {
        y: 22,
        opacity: 0,
        duration: 0.72,
        stagger: 0.08,
        ease: "power3.out",
        clearProps: "transform,opacity",
      });

      gsap.from(".sd-hero-canvas-frame", {
        y: 16,
        opacity: 0,
        scale: 0.97,
        duration: 0.9,
        delay: 0.1,
        ease: "power3.out",
        clearProps: "transform,opacity",
      });
    }, root);

    // Reliable scroll reveal via IntersectionObserver so below-the-fold content
    // can NEVER get stuck at opacity: 0 on any viewport or embedded frame.
    const sections = Array.from(root.querySelectorAll<HTMLElement>(".sd-scroll-section"));
    const revealedSet = new WeakSet<HTMLElement>();

    const revealSection = (section: HTMLElement) => {
      if (revealedSet.has(section)) return;
      revealedSet.add(section);
      const items = section.querySelectorAll<HTMLElement>(".sd-reveal-item");
      if (items.length === 0) return;
      gsap.fromTo(
        items,
        { y: 20, opacity: 0.15 },
        {
          y: 0,
          opacity: 1,
          duration: 0.65,
          stagger: 0.07,
          ease: "power2.out",
          clearProps: "transform,opacity",
        }
      );
    };

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            revealSection(entry.target as HTMLElement);
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.05, rootMargin: "0px 0px -24px 0px" }
    );

    sections.forEach((sec) => {
      const rect = sec.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.96) {
        revealSection(sec);
      } else {
        observer.observe(sec);
      }
    });

    const refreshTimer = window.setTimeout(() => ScrollTrigger.refresh(), 250);

    return () => {
      window.clearTimeout(refreshTimer);
      observer.disconnect();
      ctx.revert();
    };
  }, []);

  const scrollToSection = (id: string) => {
    const target = document.getElementById(id);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <div
      ref={pageRef}
      className="min-h-screen w-full bg-[#F5F5F5] text-[#171717] antialiased selection:bg-[#171717] selection:text-[#FFFFFF]"
    >
      {/* 3-Zone Editorial Top Bar */}
      <header className="sticky top-0 z-40 h-16 bg-[#F5F5F5]/95 backdrop-blur-sm border-b border-[#E5E5E5]">
        <div className="max-w-[1240px] mx-auto h-full px-5 md:px-10 flex items-center justify-between gap-4">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection("top");
            }}
            className="flex items-center gap-2.5 shrink-0 whitespace-nowrap"
          >
            <BrandLogo size="sm" surface="light" alt="SkyDive logo" />
            <span className="text-[16px] font-bold tracking-tight text-[#171717]">
              SkyDive
            </span>
          </a>

          <nav className="hidden md:flex items-center gap-7 text-[13px] font-medium text-[#525252]">
            <button
              type="button"
              onClick={() => scrollToSection("features")}
              className="hover:text-[#171717] transition-colors whitespace-nowrap"
            >
              Architecture
            </button>
            <button
              type="button"
              onClick={() => scrollToSection("keypad")}
              className="hover:text-[#171717] transition-colors whitespace-nowrap"
            >
              Keypad
            </button>
            <button
              type="button"
              onClick={() => scrollToSection("intelligence")}
              className="hover:text-[#171717] transition-colors whitespace-nowrap"
            >
              AI Core
            </button>
            <button
              type="button"
              onClick={() => scrollToSection("security")}
              className="hover:text-[#171717] transition-colors whitespace-nowrap"
            >
              Android App
            </button>
          </nav>

          <button
            type="button"
            onClick={onLaunchPreview}
            className="shrink-0 whitespace-nowrap px-4 py-2 rounded-full bg-[#171717] text-[#FFFFFF] text-[12.5px] font-semibold hover:bg-[#000000] transition-colors flex items-center gap-1.5"
          >
            <span>Open Launcher</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Hero Section */}
      <section
        id="top"
        className="relative bg-[#F5F5F5] border-b border-[#E5E5E5] overflow-hidden"
      >
        <div className="max-w-[1240px] mx-auto px-5 md:px-10 py-14 md:py-20 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-6 items-center">
          <div className="lg:col-span-6 space-y-6">
            <p className="sd-hero-reveal font-mono text-[11px] uppercase tracking-[0.18em] text-[#737373]">
              Android Home Launcher · Version 1.0
            </p>

            <h1
              style={{ textWrap: "balance" }}
              className="sd-hero-reveal text-[clamp(2.45rem,4.8vw,4.25rem)] font-bold leading-[1.03] tracking-[-0.035em] text-[#171717]"
            >
              Calm monochrome precision for Android.
            </h1>

            <p className="sd-hero-reveal text-[16px] md:text-[17px] leading-[1.6] text-[#525252] max-w-[48ch]">
              SkyDive strips away home-screen noise into a fast, hardware-accelerated
              Android launcher with a resizable cursor-glide keypad, grouped app drawer,
              TipTap quick notes, and multi-provider AI routing.
            </p>

            <div className="sd-hero-reveal pt-2 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={handleDownloadApk}
                disabled={apkBusy}
                className="px-6 py-3 rounded-full bg-[#171717] text-[#FFFFFF] text-[13.5px] font-semibold hover:bg-[#000000] transition-colors flex items-center gap-2 whitespace-nowrap disabled:opacity-70"
              >
                <Download className="w-4 h-4" />
                <span>
                  {apkBusy
                    ? "Checking build..."
                    : apkMeta.available && apkMeta.sizeBytes
                      ? `Download APK (${(apkMeta.sizeBytes / (1024 * 1024)).toFixed(1)} MB)`
                      : "Download APK"}
                </span>
              </button>

              <button
                type="button"
                onClick={onLaunchPreview}
                className="px-5 py-3 rounded-full bg-[#FFFFFF] text-[#171717] border border-[#D4D4D4] text-[13.5px] font-semibold hover:border-[#171717] transition-colors flex items-center gap-1.5 whitespace-nowrap"
              >
                <span>Open Live Preview</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            {apkNotice && (
              <p className="text-[12.5px] text-[#525252]">{apkNotice}</p>
            )}

            <div className="sd-hero-reveal pt-6 border-t border-[#E5E5E5] grid grid-cols-3 gap-6 max-w-[440px]">
              <div>
                <p className="font-mono text-[18px] font-semibold tabular-nums text-[#171717]">
                  2
                </p>
                <p className="text-[11.5px] text-[#737373] mt-0.5">Launcher Modes</p>
              </div>
              <div>
                <p className="font-mono text-[18px] font-semibold tabular-nums text-[#171717]">
                  4
                </p>
                <p className="text-[11.5px] text-[#737373] mt-0.5">AI Adapters</p>
              </div>
              <div>
                <p className="font-mono text-[18px] font-semibold tabular-nums text-[#171717]">
                  API 26+
                </p>
                <p className="text-[11.5px] text-[#737373] mt-0.5">Android Target</p>
              </div>
            </div>
          </div>

          {/* Unobstructed small-scale Three.js centerpiece */}
          <div className="lg:col-span-6 sd-hero-canvas-frame">
            <div className="relative w-full h-[360px] sm:h-[420px] lg:h-[480px] select-none">
              <ParachuteThreeCanvas />
            </div>
            <p className="mt-2 text-center font-mono text-[10.5px] tracking-[0.12em] uppercase text-[#737373]">
              Move pointer to tilt canopy
            </p>
          </div>
        </div>
      </section>

      {/* Monochrome Photography Editorial Strip */}
      <section className="sd-scroll-section bg-[#FFFFFF] border-b border-[#E5E5E5]">
        <div className="max-w-[1240px] mx-auto px-5 md:px-10 py-16 md:py-24">
          <div className="sd-reveal-item grid grid-cols-1 lg:grid-cols-12 gap-6 items-end mb-10">
            <div className="lg:col-span-7">
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#737373] mb-3">
                01 · Visual Restraint
              </p>
              <h2
                style={{ textWrap: "balance" }}
                className="text-[clamp(1.9rem,3.4vw,2.9rem)] font-bold leading-[1.08] tracking-[-0.03em] text-[#171717]"
              >
                Framed wallpapers, clean hierarchy, zero visual clutter.
              </h2>
            </div>
            <p className="lg:col-span-5 text-[14.5px] leading-[1.6] text-[#525252]">
              Every included monochrome wallpaper supports user-controlled fit, zoom, and
              focal positioning so photography stays composed behind your clock,
              notifications, and dock.
            </p>
          </div>

          <div className="sd-reveal-item space-y-4">
            <div className="relative overflow-hidden rounded-2xl border border-[#E5E5E5] bg-[#171717]">
              <img
                src={activeWallpaper.src}
                alt={`${activeWallpaper.label} monochrome wallpaper`}
                className="w-full h-[300px] sm:h-[380px] md:h-[440px] object-cover grayscale transition-opacity duration-300"
              />
              <div className="px-5 py-3.5 bg-[#171717] text-[#FFFFFF] flex flex-wrap items-center justify-between gap-2">
                <span className="text-[13px] font-semibold tracking-tight">
                  {activeWallpaper.label}
                </span>
                <span className="font-mono text-[11px] text-[#A3A3A3]">
                  {activeWallpaper.caption}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {WALLPAPER_SHOWCASE.map((wp) => {
                const isActive = wp.id === activeWallpaperId;
                return (
                  <button
                    key={wp.id}
                    type="button"
                    onClick={() => setActiveWallpaperId(wp.id)}
                    className={`group text-left overflow-hidden rounded-xl border transition-colors ${
                      isActive
                        ? "border-[#171717] ring-1 ring-[#171717]"
                        : "border-[#E5E5E5] hover:border-[#737373]"
                    }`}
                  >
                    <img
                      src={wp.src}
                      alt={wp.label}
                      className="w-full h-[76px] object-cover grayscale group-hover:scale-[1.03] transition-transform duration-300"
                    />
                    <div
                      className={`px-2.5 py-2 text-[11.5px] font-medium truncate ${
                        isActive
                          ? "bg-[#171717] text-[#FFFFFF]"
                          : "bg-[#F5F5F5] text-[#262626]"
                      }`}
                    >
                      {wp.label}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Architecture & App Drawer Section */}
      <section
        id="features"
        className="sd-scroll-section bg-[#F5F5F5] border-b border-[#E5E5E5]"
      >
        <div className="max-w-[1240px] mx-auto px-5 md:px-10 py-16 md:py-24 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5 space-y-5 sd-reveal-item">
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#737373]">
              02 · Drawer & Native Bridge
            </p>
            <h2
              style={{ textWrap: "balance" }}
              className="text-[clamp(1.9rem,3.2vw,2.75rem)] font-bold leading-[1.08] tracking-[-0.03em] text-[#171717]"
            >
              Real Android apps, grouped and sorted how you think.
            </h2>
            <p className="text-[15px] leading-[1.6] text-[#525252]">
              In APK mode, SkyDive queries your installed packages directly through the
              Kotlin bridge—organizing them into clean groups with instant A–Z, Most Used,
              and Recent views. The Google widget automatically expands with a More sheet
              when you have more than four Google apps installed.
            </p>

            <div className="pt-4 border-t border-[#D4D4D4] space-y-3 text-[13.5px] text-[#262626]">
              <div className="flex items-start gap-3">
                <Smartphone className="w-4 h-4 mt-0.5 shrink-0 text-[#171717]" />
                <span>Minimal Focus and Classic Split layouts switch instantaneously.</span>
              </div>
              <div className="flex items-start gap-3">
                <Grid className="w-4 h-4 mt-0.5 shrink-0 text-[#171717]" />
                <span>Collapsible notification tray folds flat without crowding widgets.</span>
              </div>
              <div className="flex items-start gap-3">
                <FileCode2 className="w-4 h-4 mt-0.5 shrink-0 text-[#171717]" />
                <span>Local offline WebView asset loader for fast cold starts.</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 sd-reveal-item rounded-2xl bg-[#FFFFFF] border border-[#E5E5E5] overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E5E5E5] flex flex-wrap items-center justify-between gap-3">
              <span className="text-[13px] font-semibold text-[#171717]">
                App Drawer Preview
              </span>
              <div className="flex items-center gap-4 text-[11.5px] font-mono">
                {(
                  [
                    { id: "groups", label: "Groups" },
                    { id: "az", label: "A–Z" },
                    { id: "used", label: "Most Used" },
                    { id: "recent", label: "Recent" },
                  ] as Array<{ id: DrawerSortMode; label: string }>
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setDrawerSort(tab.id)}
                    className={`transition-colors ${
                      drawerSort === tab.id
                        ? "text-[#171717] font-semibold underline underline-offset-4"
                        : "text-[#737373] hover:text-[#171717]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
            {drawerSort === "groups" ? (
              <div className="divide-y divide-[#E5E5E5]">
                {DRAWER_GROUPS.map((group) => (
                  <div key={group.title} className="px-6 py-4">
                    <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#737373] mb-3">
                      {group.title}
                    </p>
                    <div className="grid grid-cols-4 gap-3">
                      {group.apps.map((appName) => {
                        const Icon = APP_ICON_MAP[appName] ?? Smartphone;
                        return (
                          <div
                            key={appName}
                            className="flex flex-col items-center text-center gap-1.5"
                          >
                            <div className="w-11 h-11 rounded-2xl bg-[#171717] text-[#FFFFFF] flex items-center justify-center">
                              <Icon className="w-5 h-5" />
                            </div>
                            <span className="text-[11.5px] text-[#262626] truncate w-full">
                              {appName}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="px-6 py-5">
                <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#737373] mb-4">
                  Sorted by{" "}
                  {drawerSort === "az"
                    ? "Alphabetical (A–Z)"
                    : drawerSort === "used"
                      ? "Most Used"
                      : "Recently Opened"}
                </p>
                <div className="grid grid-cols-4 gap-x-3 gap-y-5">
                  {sortedFlatApps.map((appName) => {
                    const Icon = APP_ICON_MAP[appName] ?? Smartphone;
                    return (
                      <div
                        key={appName}
                        className="flex flex-col items-center text-center gap-1.5"
                      >
                        <div className="w-11 h-11 rounded-2xl bg-[#171717] text-[#FFFFFF] flex items-center justify-center">
                          <Icon className="w-5 h-5" />
                        </div>
                        <span className="text-[11.5px] text-[#262626] truncate w-full">
                          {appName}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Interactive BlackBerry-Style Keypad Preview Section */}
      <section
        id="keypad"
        className="sd-scroll-section bg-[#FFFFFF] border-b border-[#E5E5E5]"
      >
        <div className="max-w-[1240px] mx-auto px-5 md:px-10 py-16 md:py-24 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 order-2 lg:order-1 sd-reveal-item">
            <div className="rounded-2xl border border-[#E5E5E5] bg-[#171717] text-[#FFFFFF] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#262626] flex items-center justify-between">
                <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#A3A3A3]">
                  Live Cursor-Glide Demo
                </span>
                <span className="font-mono text-[11px] tabular-nums text-[#A3A3A3]">
                  pos {caretIndex}/{sampleText.length}
                </span>
              </div>

              <div className="px-5 py-6 bg-[#0F0F0F] font-mono text-[14.5px] leading-relaxed text-[#E5E5E5] min-h-[82px]">
                <span>{sampleText.slice(0, caretIndex)}</span>
                <span className="inline-block w-[2px] h-[1.1em] bg-[#FFFFFF] align-middle mx-[1px]" />
                <span className="text-[#A3A3A3]">{sampleText.slice(caretIndex)}</span>
              </div>

              <div className="p-4 bg-[#171717] border-t border-[#262626] space-y-2.5 select-none">
                <div className="grid grid-cols-10 gap-1.5 text-center font-mono text-[12px] text-[#D4D4D4]">
                  {["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"].map((k) => (
                    <div
                      key={k}
                      className="py-2 rounded-lg bg-[#262626] border border-[#333333]"
                    >
                      {k}
                    </div>
                  ))}
                </div>
                <div className="px-3">
                  <div
                    role="slider"
                    aria-label="Drag across spacebar to move cursor"
                    aria-valuemin={0}
                    aria-valuemax={sampleText.length}
                    aria-valuenow={caretIndex}
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowLeft")
                        setCaretIndex((i) => Math.max(0, i - 1));
                      if (e.key === "ArrowRight")
                        setCaretIndex((i) => Math.min(sampleText.length, i + 1));
                    }}
                    onPointerDown={(e) => {
                      e.currentTarget.setPointerCapture(e.pointerId);
                      dragStartRef.current = { x: e.clientX, moved: 0 };
                      setIsGliding(true);
                    }}
                    onPointerMove={(e) => {
                      if (!dragStartRef.current) return;
                      const delta = e.clientX - dragStartRef.current.x;
                      const step = Math.trunc((delta - dragStartRef.current.moved) / 14);
                      if (step !== 0) {
                        dragStartRef.current.moved += step * 14;
                        setCaretIndex((prev) =>
                          Math.max(0, Math.min(sampleText.length, prev + step))
                        );
                      }
                    }}
                    onPointerUp={() => {
                      dragStartRef.current = null;
                      setIsGliding(false);
                    }}
                    onPointerCancel={() => {
                      dragStartRef.current = null;
                      setIsGliding(false);
                    }}
                    className={`w-full h-11 rounded-xl border flex items-center justify-center font-mono text-[11.5px] tracking-[0.14em] uppercase cursor-ew-resize touch-none transition-colors ${
                      isGliding
                        ? "bg-[#FFFFFF] text-[#171717] border-[#FFFFFF]"
                        : "bg-[#262626] text-[#E5E5E5] border-[#404040] hover:border-[#737373]"
                    }`}
                  >
                    {isGliding ? "‹ cursor ›" : "‹ drag spacebar to glide ›"}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 order-1 lg:order-2 space-y-5 sd-reveal-item">
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#737373]">
              03 · Tactile Input
            </p>
            <h2
              style={{ textWrap: "balance" }}
              className="text-[clamp(1.9rem,3.2vw,2.75rem)] font-bold leading-[1.08] tracking-[-0.03em] text-[#171717]"
            >
              Built-in keypad with adjustable height and cursor glide.
            </h2>
            <p className="text-[15px] leading-[1.6] text-[#525252]">
              Inspired by physical communicator keyboards, the integrated keypad stays
              anchored below your notes and AI bar. Drag left or right across the spacebar
              to step the caret precisely—or resize key height, spacing, and bottom margin
              inside Settings.
            </p>
            <div className="flex items-center gap-2.5 text-[13px] font-medium text-[#262626]">
              <Keyboard className="w-4 h-4 shrink-0" />
              <span>Try dragging across the spacebar on the left.</span>
            </div>
          </div>
        </div>
      </section>

      {/* Dark Contrast Band: AI Core & Productivity */}
      <section
        id="intelligence"
        className="sd-scroll-section bg-[#171717] text-[#FFFFFF] border-b border-[#262626]"
      >
        <div className="max-w-[1240px] mx-auto px-5 md:px-10 py-16 md:py-24">
          <div className="sd-reveal-item grid grid-cols-1 lg:grid-cols-12 gap-6 items-end mb-12">
            <div className="lg:col-span-7">
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#A3A3A3] mb-3">
                04 · Plug-and-Play AI Core
              </p>
              <h2
                style={{ textWrap: "balance" }}
                className="text-[clamp(1.9rem,3.4vw,2.9rem)] font-bold leading-[1.08] tracking-[-0.03em]"
              >
                Bring one API key. Four providers share the same launcher tools.
              </h2>
            </div>
            <p className="lg:col-span-5 text-[14.5px] leading-[1.6] text-[#A3A3A3]">
              Every adapter runs server-side with full access to notes, TipTap quick
              notes, tasks, files, wallpaper framing, keypad dimensions, and Artifact
              Studio documents. Private keys are never bundled into the APK.
            </p>
          </div>

          <div className="sd-reveal-item grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 border-t border-l border-[#262626]">
            {AI_PROVIDERS.map((provider) => (
              <div
                key={provider.name}
                className="p-6 border-r border-b border-[#262626] flex flex-col justify-between min-h-[170px]"
              >
                <div>
                  <h3 className="text-[18px] font-semibold tracking-tight text-[#FFFFFF]">
                    {provider.name}
                  </h3>
                  <p className="mt-2.5 text-[13px] leading-[1.55] text-[#A3A3A3]">
                    {provider.capability}
                  </p>
                </div>
                <p className="mt-5 font-mono text-[11px] uppercase tracking-[0.12em] text-[#A3A3A3]">
                  {provider.role}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Privacy & Native Android Architecture Section */}
      <section
        id="security"
        className="sd-scroll-section bg-[#F5F5F5] border-b border-[#E5E5E5]"
      >
        <div className="max-w-[1240px] mx-auto px-5 md:px-10 py-16 md:py-24">
          <div className="sd-reveal-item grid grid-cols-1 lg:grid-cols-12 gap-6 items-end mb-12">
            <div className="lg:col-span-7">
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#737373] mb-3">
                05 · Privacy &amp; Craft
              </p>
              <h2
                style={{ textWrap: "balance" }}
                className="text-[clamp(1.9rem,3.2vw,2.75rem)] font-bold leading-[1.08] tracking-[-0.03em] text-[#171717]"
              >
                Engineered for speed, privacy, and everyday reliability.
              </h2>
            </div>
            <p className="lg:col-span-5 text-[14.5px] leading-[1.6] text-[#525252]">
              SkyDive keeps its Android footprint lean and respectful of your device—your
              data, preferences, and app activity stay firmly under your control.
            </p>
          </div>

          <div className="sd-reveal-item grid grid-cols-1 md:grid-cols-3 border-t border-l border-[#E5E5E5] bg-[#FFFFFF]">
            {SECURITY_PILLARS.map(({ title, description, Icon }) => (
              <div
                key={title}
                className="p-7 border-r border-b border-[#E5E5E5] flex flex-col justify-between gap-6"
              >
                <div className="w-10 h-10 rounded-xl bg-[#171717] text-[#FFFFFF] flex items-center justify-center">
                  <Icon className="w-4.5 h-4.5" />
                </div>
                <div className="space-y-2">
                  <h3 className="text-[17px] font-semibold tracking-tight text-[#171717]">
                    {title}
                  </h3>
                  <p className="text-[13.5px] leading-[1.6] text-[#525252]">
                    {description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final Call to Action */}
      <section className="bg-[#FFFFFF]">
        <div className="max-w-[1240px] mx-auto px-5 md:px-10 py-16 md:py-20 flex flex-col md:flex-row md:items-center md:justify-between gap-8">
          <div className="space-y-2 max-w-[540px]">
            <h2
              style={{ textWrap: "balance" }}
              className="text-[clamp(1.7rem,3vw,2.4rem)] font-bold tracking-[-0.03em] text-[#171717]"
            >
              Experience SkyDive right here in your browser.
            </h2>
            <p className="text-[14.5px] text-[#525252]">
              Explore Minimal Focus, Classic Split, TipTap Quick Notes, Artifact Studio,
              and the customizable cursor-glide keypad.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0 self-start md:self-auto">
            <button
              type="button"
              onClick={handleDownloadApk}
              disabled={apkBusy}
              className="px-6 py-3.5 rounded-full bg-[#171717] text-[#FFFFFF] text-[14px] font-semibold hover:bg-[#000000] transition-colors flex items-center gap-2 whitespace-nowrap disabled:opacity-70"
            >
              <Download className="w-4 h-4" />
              <span>Download APK</span>
            </button>
            <button
              type="button"
              onClick={onLaunchPreview}
              className="px-6 py-3.5 rounded-full bg-[#FFFFFF] text-[#171717] border border-[#D4D4D4] text-[14px] font-semibold hover:border-[#171717] transition-colors flex items-center gap-2 whitespace-nowrap"
            >
              <span>Open Live Preview</span>
              <ArrowUpRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Quiet Editorial Footer */}
      <footer className="bg-[#F5F5F5] border-t border-[#E5E5E5]">
        <div className="max-w-[1240px] mx-auto px-5 md:px-10 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-[12.5px] text-[#737373]">
          <div className="flex items-center gap-2">
            <BrandLogo size="sm" surface="light" alt="SkyDive logo" />
            <span className="font-semibold text-[#171717]">SkyDive</span>
            <span>·</span>
            <span>Monochrome AI Launcher for Android</span>
          </div>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => scrollToSection("security")}
              className="hover:text-[#171717] transition-colors"
            >
              Privacy &amp; Craft
            </button>
            <button
              type="button"
              onClick={onLaunchPreview}
              className="hover:text-[#171717] transition-colors"
            >
              Live Preview
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
