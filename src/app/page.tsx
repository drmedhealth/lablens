import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { Disclaimer } from "@/components/ui/Disclaimer";
import { CommandPalette } from "@/features/command/components/CommandPalette";
import { Hero } from "@/features/hero/components/Hero";
import { InfoSections } from "@/features/marketing/components/InfoSections";
import { GettingStarted } from "@/features/onboarding/components/GettingStarted";
import { SettingsDrawer } from "@/features/settings/components/SettingsDrawer";
import { Workspace } from "@/features/workspace/components/Workspace";

export default function HomePage() {
  return (
    <>
      <Header />
      <main id="main" tabIndex={-1} className="outline-none">
        <Hero />
        <div className="mx-auto mb-10 max-w-7xl px-4 sm:px-6">
          <Disclaimer />
        </div>
        <GettingStarted />
        <Workspace />
        <InfoSections />
      </main>
      <Footer />
      <SettingsDrawer />
      <CommandPalette />
    </>
  );
}
